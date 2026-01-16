import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { v4 as uuidv4 } from "uuid";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ versionId: string }> }
) {
  try {
    const { versionId } = await params;
    const supabase = await createClient();

    // Get approvers and their approval status
    const { data: approvers, error: approversError } = await supabase
      .from("workflow_version_approvers")
      .select(`
        *,
        workflow_approvals (
          status,
          decided_at
        )
      `)
      .eq("version_id", versionId);

    if (approversError) {
      throw approversError;
    }

    const { data: approvals, error: approvalsError } = await supabase
      .from("workflow_approvals")
      .select("*")
      .eq("version_id", versionId);

    if (approvalsError) {
      throw approvalsError;
    }

    return NextResponse.json({ approvers, approvals });
  } catch (error) {
    console.error("Error fetching approvals:", error);
    return NextResponse.json(
      { error: "Failed to fetch approvals" },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ versionId: string }> }
) {
  try {
    const { versionId } = await params;
    const { status } = await request.json();

    if (!status || !["approved", "changes_requested"].includes(status)) {
      return NextResponse.json(
        { error: "Valid status is required (approved or changes_requested)" },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    // Check if user has permission and get workspace
    const { data: version, error: versionError } = await supabase
      .from("workflow_versions")
      .select(`
        workflow_id,
        workflows (
          workspace_id
        )
      `)
      .eq("id", versionId)
      .single();

    if (versionError || !version) {
      return NextResponse.json(
        { error: "Version not found" },
        { status: 404 }
      );
    }

    // Extract workspace_id from the joined workflows data
    const workflowsData = version.workflows as unknown as { workspace_id: string } | { workspace_id: string }[] | null;
    const workspaceId = Array.isArray(workflowsData)
      ? workflowsData[0]?.workspace_id
      : workflowsData?.workspace_id;

    // Check subscription plan for approvals feature
    const { data: subscription } = await supabase
      .from("subscriptions")
      .select("plan")
      .eq("workspace_id", workspaceId)
      .single();

    const plan = subscription?.plan ?? "free";
    if (plan === "free") {
      return NextResponse.json(
        { error: "Approvals require a Pro or Studio plan" },
        { status: 403 }
      );
    }

    // Upsert approval
    const { data: approval, error } = await supabase
      .from("workflow_approvals")
      .upsert(
        {
          version_id: versionId,
          approver_user_id: user.id,
          status,
          decided_at: new Date().toISOString(),
        },
        {
          onConflict: "version_id,approver_user_id",
        }
      )
      .select()
      .single();

    if (error) {
      throw error;
    }

    // Check if all required approvals are met
    const { data: allApprovers } = await supabase
      .from("workflow_version_approvers")
      .select("approver_user_id, required")
      .eq("version_id", versionId);

    const { data: allApprovals } = await supabase
      .from("workflow_approvals")
      .select("approver_user_id, status")
      .eq("version_id", versionId);

    const requiredApprovers = allApprovers?.filter((a) => a.required) ?? [];
    const approvedIds = new Set(
      allApprovals?.filter((a) => a.status === "approved").map((a) => a.approver_user_id) ?? []
    );

    const allRequired = requiredApprovers.every((a) => approvedIds.has(a.approver_user_id));

    if (allRequired && requiredApprovers.length > 0) {
      // Update version status to approved
      await supabase
        .from("workflow_versions")
        .update({ status: "approved" })
        .eq("id", versionId);
    }

    // Create audit event
    await supabase.from("audit_events").insert({
      id: uuidv4(),
      workspace_id: workspaceId,
      workflow_id: version.workflow_id,
      version_id: versionId,
      actor_id: user.id,
      type: `approval.${status}`,
      payload: { status },
    });

    return NextResponse.json({ approval, allRequiredMet: allRequired });
  } catch (error) {
    console.error("Error creating approval:", error);
    return NextResponse.json(
      { error: "Failed to create approval" },
      { status: 500 }
    );
  }
}
