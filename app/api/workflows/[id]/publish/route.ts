import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { v4 as uuidv4 } from "uuid";
import { computeDiff } from "@/lib/workflowSpec/diff";
import type { WorkflowSnapshot } from "@/lib/workflowSpec/schema";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: workflowId } = await params;
    const { snapshot } = await request.json();

    if (!snapshot) {
      return NextResponse.json(
        { error: "Snapshot is required" },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      // Anonymous publish - return guidance
      return NextResponse.json({
        isAnonymous: true,
        message: "Store version in localStorage",
        localVersion: {
          id: uuidv4(),
          versionNumber: 1, // Will be overridden by client
          snapshot,
          createdAt: new Date().toISOString(),
        },
      });
    }

    // Get workflow and previous version
    const { data: workflow, error: workflowError } = await supabase
      .from("workflows")
      .select("workspace_id")
      .eq("id", workflowId)
      .single();

    if (workflowError || !workflow) {
      return NextResponse.json(
        { error: "Workflow not found" },
        { status: 404 }
      );
    }

    // Get latest version for diff computation
    const { data: latestVersion } = await supabase
      .from("workflow_versions")
      .select("version_number, snapshot_json")
      .eq("workflow_id", workflowId)
      .order("version_number", { ascending: false })
      .limit(1)
      .single();

    const previousSnapshot: WorkflowSnapshot | null = latestVersion?.snapshot_json ?? null;
    const newVersionNumber = (latestVersion?.version_number ?? 0) + 1;

    // Compute diff
    const diff = computeDiff(previousSnapshot, snapshot);

    // Create new version
    const versionId = uuidv4();

    const { data: version, error: versionError } = await supabase
      .from("workflow_versions")
      .insert({
        id: versionId,
        workflow_id: workflowId,
        version_number: newVersionNumber,
        status: "published",
        created_by: user.id,
        snapshot_json: snapshot,
        diff_json: diff.items.length > 0 ? diff : null,
        diff_summary: diff.summary,
      })
      .select()
      .single();

    if (versionError) {
      throw versionError;
    }

    // Update workflow updated_at
    await supabase
      .from("workflows")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", workflowId);

    // Create audit event
    await supabase.from("audit_events").insert({
      id: uuidv4(),
      workspace_id: workflow.workspace_id,
      workflow_id: workflowId,
      version_id: versionId,
      actor_id: user.id,
      type: "version.published",
      payload: {
        version_number: newVersionNumber,
        diff_summary: diff.summary,
      },
    });

    return NextResponse.json({ version, diff });
  } catch (error) {
    console.error("Error publishing version:", error);
    return NextResponse.json(
      { error: "Failed to publish version" },
      { status: 500 }
    );
  }
}
