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

    const { data: comments, error } = await supabase
      .from("workflow_comments")
      .select("*")
      .eq("version_id", versionId)
      .order("created_at", { ascending: true });

    if (error) {
      throw error;
    }

    return NextResponse.json({ comments });
  } catch (error) {
    console.error("Error fetching comments:", error);
    return NextResponse.json(
      { error: "Failed to fetch comments" },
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
    const { nodeId, body, parentId } = await request.json();

    if (!nodeId || !body) {
      return NextResponse.json(
        { error: "nodeId and body are required" },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      // Anonymous comment - return guidance
      return NextResponse.json({
        isAnonymous: true,
        message: "Store comment in localStorage",
        localComment: {
          id: uuidv4(),
          versionId,
          nodeId,
          parentId: parentId || null,
          body,
          createdAt: new Date().toISOString(),
        },
      });
    }

    // Get version to get workflow_id
    const { data: version, error: versionError } = await supabase
      .from("workflow_versions")
      .select("workflow_id")
      .eq("id", versionId)
      .single();

    if (versionError || !version) {
      return NextResponse.json(
        { error: "Version not found" },
        { status: 404 }
      );
    }

    // Create comment
    const { data: comment, error } = await supabase
      .from("workflow_comments")
      .insert({
        id: uuidv4(),
        workflow_id: version.workflow_id,
        version_id: versionId,
        node_id: nodeId,
        parent_id: parentId || null,
        body,
        created_by: user.id,
      })
      .select()
      .single();

    if (error) {
      throw error;
    }

    return NextResponse.json({ comment });
  } catch (error) {
    console.error("Error creating comment:", error);
    return NextResponse.json(
      { error: "Failed to create comment" },
      { status: 500 }
    );
  }
}
