import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { v4 as uuidv4 } from "uuid";
import type { AnonState } from "@/lib/storage/anon";

export async function POST(request: Request) {
  try {
    const { anonState }: { anonState: AnonState } = await request.json();

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    // Check if user already has a workspace
    let { data: membership } = await supabase
      .from("workspace_members")
      .select("workspace_id")
      .eq("user_id", user.id)
      .single();

    let workspaceId: string;

    if (!membership) {
      // Create workspace for new user
      workspaceId = uuidv4();

      await supabase.from("workspaces").insert({
        id: workspaceId,
        name: "My Workspace",
        owner_id: user.id,
      });

      await supabase.from("workspace_members").insert({
        workspace_id: workspaceId,
        user_id: user.id,
        role: "owner",
      });

      // Create default entitlements
      await supabase.from("entitlements").insert({
        workspace_id: workspaceId,
        ai_credits_remaining: 10,
      });

      // Create free subscription
      await supabase.from("subscriptions").insert({
        workspace_id: workspaceId,
        plan: "free",
        status: "active",
      });
    } else {
      workspaceId = membership.workspace_id;
    }

    // Migrate workflows if provided
    if (anonState?.workflows?.length) {
      for (const localWorkflow of anonState.workflows) {
        const workflowId = uuidv4();
        const embedToken = uuidv4();

        // Create workflow
        await supabase.from("workflows").insert({
          id: workflowId,
          workspace_id: workspaceId,
          title: localWorkflow.title,
          description: localWorkflow.description || "",
          created_by: user.id,
          embed_token: embedToken,
          created_at: localWorkflow.createdAt,
          updated_at: localWorkflow.updatedAt,
        });

        // Migrate versions
        for (const localVersion of localWorkflow.versions || []) {
          const versionId = uuidv4();

          await supabase.from("workflow_versions").insert({
            id: versionId,
            workflow_id: workflowId,
            version_number: localVersion.versionNumber,
            status: "published",
            created_by: user.id,
            snapshot_json: localVersion.snapshot,
            diff_summary: localVersion.diffSummary || null,
            created_at: localVersion.createdAt,
          });

          // Migrate comments for this version
          const versionComments = (localWorkflow.comments || []).filter(
            (c) => c.versionId === localVersion.id
          );

          for (const localComment of versionComments) {
            await supabase.from("workflow_comments").insert({
              id: uuidv4(),
              workflow_id: workflowId,
              version_id: versionId,
              node_id: localComment.nodeId,
              parent_id: null, // Parent IDs would need mapping
              body: localComment.body,
              created_by: user.id,
              created_at: localComment.createdAt,
            });
          }
        }

        // Create audit event
        await supabase.from("audit_events").insert({
          id: uuidv4(),
          workspace_id: workspaceId,
          workflow_id: workflowId,
          actor_id: user.id,
          type: "workflow.migrated",
          payload: {
            title: localWorkflow.title,
            versionsCount: localWorkflow.versions?.length || 0,
          },
        });
      }
    }

    return NextResponse.json({
      success: true,
      workspaceId,
      migratedWorkflows: anonState?.workflows?.length ?? 0,
    });
  } catch (error) {
    console.error("Error migrating data:", error);
    return NextResponse.json(
      { error: "Failed to migrate data" },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  // Handle redirect after signup
  const { searchParams } = new URL(request.url);
  const redirect = searchParams.get("redirect") || "/app";

  // Return HTML that will trigger client-side migration
  return new NextResponse(
    `<!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Migrating...</title>
    </head>
    <body>
      <p>Setting up your account...</p>
      <script>
        (async function() {
          const STORAGE_KEY = "ff_anon_state_v1";
          const stored = localStorage.getItem(STORAGE_KEY);

          if (stored) {
            try {
              const anonState = JSON.parse(stored);
              if (anonState.workflows && anonState.workflows.length > 0) {
                const response = await fetch("/api/migrate", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ anonState }),
                });

                if (response.ok) {
                  localStorage.removeItem(STORAGE_KEY);
                }
              }
            } catch (e) {
              console.error("Migration error:", e);
            }
          }

          window.location.href = "${redirect}";
        })();
      </script>
    </body>
    </html>`,
    {
      headers: { "Content-Type": "text/html" },
    }
  );
}
