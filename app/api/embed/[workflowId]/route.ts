import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ workflowId: string }> }
) {
  try {
    const { workflowId } = await params;
    const { searchParams } = new URL(request.url);
    const token = searchParams.get("t");
    const versionId = searchParams.get("v");

    if (!token) {
      return NextResponse.json(
        { error: "Token is required" },
        { status: 400 }
      );
    }

    // Use service client to bypass RLS for embed access
    const supabase = await createServiceClient();

    // Verify token and get workflow
    const { data: workflow, error: workflowError } = await supabase
      .from("workflows")
      .select(`
        id,
        title,
        description,
        embed_enabled,
        embed_token,
        workspace_id
      `)
      .eq("id", workflowId)
      .eq("embed_token", token)
      .single();

    if (workflowError || !workflow) {
      return NextResponse.json(
        { error: "Workflow not found or invalid token" },
        { status: 404 }
      );
    }

    if (!workflow.embed_enabled) {
      return NextResponse.json(
        { error: "Embedding is not enabled for this workflow" },
        { status: 403 }
      );
    }

    // Get version(s)
    let versionQuery = supabase
      .from("workflow_versions")
      .select(`
        id,
        version_number,
        status,
        snapshot_json,
        diff_summary,
        created_at
      `)
      .eq("workflow_id", workflowId);

    if (versionId) {
      versionQuery = versionQuery.eq("id", versionId);
    } else {
      // Get latest version
      versionQuery = versionQuery
        .order("version_number", { ascending: false })
        .limit(1);
    }

    const { data: versions, error: versionError } = await versionQuery;

    if (versionError) {
      throw versionError;
    }

    const version = versions?.[0] ?? null;

    // Check if workspace has unbranded embeds
    const { data: subscription } = await supabase
      .from("subscriptions")
      .select("plan")
      .eq("workspace_id", workflow.workspace_id)
      .single();

    const plan = subscription?.plan ?? "free";
    const showBranding = plan === "free";

    // Get audit highlights for this version
    const { data: auditEvents } = await supabase
      .from("audit_events")
      .select("type, payload, created_at")
      .eq("workflow_id", workflowId)
      .eq("version_id", version?.id)
      .order("created_at", { ascending: false })
      .limit(10);

    return NextResponse.json({
      workflow: {
        id: workflow.id,
        title: workflow.title,
        description: workflow.description,
      },
      version,
      auditHighlights: auditEvents ?? [],
      showBranding,
    });
  } catch (error) {
    console.error("Error fetching embed data:", error);
    return NextResponse.json(
      { error: "Failed to fetch embed data" },
      { status: 500 }
    );
  }
}
