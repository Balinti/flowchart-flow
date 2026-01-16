import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { v4 as uuidv4 } from "uuid";

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({
        workflows: [],
        isAnonymous: true,
        message: "Use localStorage for anonymous workflows",
      });
    }

    // Get user's workspace
    const { data: membership } = await supabase
      .from("workspace_members")
      .select("workspace_id")
      .eq("user_id", user.id)
      .single();

    if (!membership) {
      return NextResponse.json({ workflows: [] });
    }

    // Get workflows
    const { data: workflows, error } = await supabase
      .from("workflows")
      .select(`
        *,
        workflow_versions (
          id,
          version_number,
          status,
          created_at
        )
      `)
      .eq("workspace_id", membership.workspace_id)
      .order("updated_at", { ascending: false });

    if (error) {
      throw error;
    }

    return NextResponse.json({ workflows });
  } catch (error) {
    console.error("Error fetching workflows:", error);
    return NextResponse.json(
      { error: "Failed to fetch workflows" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const { title, description } = await request.json();

    if (!title) {
      return NextResponse.json(
        { error: "Title is required" },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      // Anonymous user - return guidance to use localStorage
      return NextResponse.json({
        isAnonymous: true,
        message: "Store workflow in localStorage",
        localWorkflow: {
          id: uuidv4(),
          title,
          description: description || "",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          versions: [],
          comments: [],
        },
      });
    }

    // Get user's workspace
    const { data: membership } = await supabase
      .from("workspace_members")
      .select("workspace_id")
      .eq("user_id", user.id)
      .single();

    if (!membership) {
      return NextResponse.json(
        { error: "No workspace found" },
        { status: 404 }
      );
    }

    // Create workflow
    const workflowId = uuidv4();
    const embedToken = uuidv4();

    const { data: workflow, error } = await supabase
      .from("workflows")
      .insert({
        id: workflowId,
        workspace_id: membership.workspace_id,
        title,
        description: description || "",
        created_by: user.id,
        embed_token: embedToken,
      })
      .select()
      .single();

    if (error) {
      throw error;
    }

    // Create audit event
    await supabase.from("audit_events").insert({
      id: uuidv4(),
      workspace_id: membership.workspace_id,
      workflow_id: workflowId,
      actor_id: user.id,
      type: "workflow.created",
      payload: { title },
    });

    return NextResponse.json({ workflow });
  } catch (error) {
    console.error("Error creating workflow:", error);
    return NextResponse.json(
      { error: "Failed to create workflow" },
      { status: 500 }
    );
  }
}
