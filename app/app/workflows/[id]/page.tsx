"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  getWorkflow,
  updateWorkflow,
  addVersion,
  addComment,
  type LocalWorkflow,
  type LocalComment,
  shouldShowSignupPrompt,
} from "@/lib/storage/anon";
import { computeDiff } from "@/lib/workflowSpec/diff";
import type { WorkflowSnapshot, WorkflowNode } from "@/lib/workflowSpec/schema";
import { SignupPrompt } from "@/components/SignupPrompt";
import { NodeEditor } from "@/components/NodeEditor";
import { CommentsPanel } from "@/components/CommentsPanel";

interface DBWorkflow {
  id: string;
  title: string;
  description: string;
  embed_enabled: boolean;
  embed_token: string;
  workspace_id: string;
  workflow_versions: {
    id: string;
    version_number: number;
    status: string;
    snapshot_json: WorkflowSnapshot;
    diff_json: unknown;
    diff_summary: string;
    created_at: string;
  }[];
  workflow_comments: {
    id: string;
    version_id: string;
    node_id: string;
    parent_id: string | null;
    body: string;
    created_by: string;
    created_at: string;
  }[];
}

export default function WorkflowEditorPage() {
  const params = useParams();
  const router = useRouter();
  const workflowId = params.id as string;

  const [user, setUser] = useState<{ id: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [workflow, setWorkflow] = useState<DBWorkflow | LocalWorkflow | null>(null);
  const [snapshot, setSnapshot] = useState<WorkflowSnapshot | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [hasChanges, setHasChanges] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [showSignupPrompt, setShowSignupPrompt] = useState(false);

  const loadWorkflow = useCallback(async () => {
    if (user) {
      // Fetch from API
      const response = await fetch(`/api/workflows/${workflowId}`);
      const data = await response.json();
      if (data.workflow) {
        setWorkflow(data.workflow);
        // Load latest version snapshot
        const versions = data.workflow.workflow_versions;
        if (versions && versions.length > 0) {
          const latest = versions.sort(
            (a: { version_number: number }, b: { version_number: number }) => b.version_number - a.version_number
          )[0];
          setSnapshot(latest.snapshot_json);
        } else {
          // Initialize empty snapshot
          setSnapshot({
            version: 1,
            nodes: [],
            metadata: { created_at: new Date().toISOString() },
          });
        }
      }
    } else {
      // Load from localStorage
      const localWorkflow = getWorkflow(workflowId);
      if (localWorkflow) {
        setWorkflow(localWorkflow);
        if (localWorkflow.versions.length > 0) {
          const latest = localWorkflow.versions[localWorkflow.versions.length - 1];
          setSnapshot(latest.snapshot);
        } else {
          setSnapshot({
            version: 1,
            nodes: [],
            metadata: { created_at: new Date().toISOString() },
          });
        }
      }
    }
    setLoading(false);
  }, [user, workflowId]);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user);
    });
  }, []);

  useEffect(() => {
    loadWorkflow();
  }, [user, loadWorkflow]);

  const handleNodeUpdate = (nodeId: string, updates: Partial<WorkflowNode>) => {
    if (!snapshot) return;

    const updatedNodes = snapshot.nodes.map((node) =>
      node.node_id === nodeId ? { ...node, ...updates } : node
    );

    setSnapshot({
      ...snapshot,
      nodes: updatedNodes,
    });
    setHasChanges(true);
  };

  const handleAddNode = () => {
    if (!snapshot) return;

    const newNode: WorkflowNode = {
      node_id: crypto.randomUUID(),
      type: "step",
      title: "New Step",
      next: null,
      position: { x: 0, y: snapshot.nodes.length * 100 },
    };

    // Link previous node to this one
    const lastNode = snapshot.nodes[snapshot.nodes.length - 1];
    if (lastNode && lastNode.type !== "end") {
      if (lastNode.type === "decision") {
        if (!lastNode.yes_next) lastNode.yes_next = newNode.node_id;
      } else {
        lastNode.next = newNode.node_id;
      }
    }

    setSnapshot({
      ...snapshot,
      nodes: [...snapshot.nodes, newNode],
    });
    setHasChanges(true);
    setSelectedNodeId(newNode.node_id);
  };

  const handleDeleteNode = (nodeId: string) => {
    if (!snapshot) return;

    const updatedNodes = snapshot.nodes.filter((n) => n.node_id !== nodeId);

    // Update references to deleted node
    for (const node of updatedNodes) {
      if (node.next === nodeId) node.next = null;
      if (node.yes_next === nodeId) node.yes_next = null;
      if (node.no_next === nodeId) node.no_next = null;
    }

    setSnapshot({
      ...snapshot,
      nodes: updatedNodes,
    });
    setHasChanges(true);
    if (selectedNodeId === nodeId) {
      setSelectedNodeId(null);
    }
  };

  const handlePublish = async () => {
    if (!snapshot || !workflow) return;

    setPublishing(true);

    try {
      const currentSnapshot: WorkflowSnapshot = {
        ...snapshot,
        metadata: {
          ...snapshot.metadata,
          created_at: new Date().toISOString(),
        },
      };

      if (user && "workspace_id" in workflow) {
        // Publish via API
        const response = await fetch(`/api/workflows/${workflowId}/publish`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ snapshot: currentSnapshot }),
        });

        const data = await response.json();
        if (data.error) {
          throw new Error(data.error);
        }

        // Reload workflow
        loadWorkflow();
      } else {
        // Publish locally
        const localWorkflow = workflow as LocalWorkflow;
        const previousVersion = localWorkflow.versions[localWorkflow.versions.length - 1];
        const previousSnapshot = previousVersion?.snapshot ?? null;

        const diff = computeDiff(previousSnapshot, currentSnapshot);
        addVersion(workflowId, currentSnapshot, diff.summary);

        // Reload
        const updated = getWorkflow(workflowId);
        if (updated) setWorkflow(updated);

        // Check for signup prompt
        if (shouldShowSignupPrompt()) {
          setShowSignupPrompt(true);
        }
      }

      setHasChanges(false);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to publish");
    } finally {
      setPublishing(false);
    }
  };

  const handleAddComment = async (nodeId: string, body: string) => {
    if (!workflow) return;

    if (user && "workspace_id" in workflow) {
      const versions = (workflow as DBWorkflow).workflow_versions;
      const latestVersion = versions[versions.length - 1];
      if (!latestVersion) return;

      await fetch(`/api/versions/${latestVersion.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nodeId, body }),
      });

      loadWorkflow();
    } else {
      const localWorkflow = workflow as LocalWorkflow;
      const latestVersion = localWorkflow.versions[localWorkflow.versions.length - 1];
      if (!latestVersion) return;

      addComment(workflowId, latestVersion.id, nodeId, body);
      const updated = getWorkflow(workflowId);
      if (updated) setWorkflow(updated);
    }
  };

  const selectedNode = snapshot?.nodes.find((n) => n.node_id === selectedNodeId);

  const comments: LocalComment[] = workflow
    ? "workflow_comments" in workflow
      ? (workflow as DBWorkflow).workflow_comments.map((c) => ({
          id: c.id,
          versionId: c.version_id,
          nodeId: c.node_id,
          parentId: c.parent_id,
          body: c.body,
          createdAt: c.created_at,
        }))
      : (workflow as LocalWorkflow).comments
    : [];

  const nodeComments = selectedNodeId
    ? comments.filter((c) => c.nodeId === selectedNodeId)
    : [];

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full"></div>
      </div>
    );
  }

  if (!workflow) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-bold text-gray-900 mb-2">Workflow not found</h2>
          <Link href="/app" className="text-blue-600 hover:underline">
            Back to workflows
          </Link>
        </div>
      </div>
    );
  }

  const workflowTitle = "title" in workflow ? workflow.title : "";
  const versions =
    "workflow_versions" in workflow
      ? (workflow as DBWorkflow).workflow_versions
      : (workflow as LocalWorkflow).versions.map((v) => ({
          id: v.id,
          version_number: v.versionNumber,
          status: "published",
          created_at: v.createdAt,
        }));

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="border-b bg-white sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-4">
              <Link href="/app" className="text-gray-400 hover:text-gray-600">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
              </Link>
              <div>
                <h1 className="font-semibold text-gray-900">{workflowTitle}</h1>
                <p className="text-sm text-gray-500">
                  {versions.length} version{versions.length !== 1 ? "s" : ""}
                  {hasChanges && " (unsaved changes)"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {versions.length > 0 && (
                <Link
                  href={`/app/workflows/${workflowId}/versions/${versions[versions.length - 1].id}`}
                  className="px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  View versions
                </Link>
              )}
              <button
                onClick={handlePublish}
                disabled={publishing || !hasChanges}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {publishing ? "Publishing..." : "Publish version"}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main content */}
      <div className="flex-1 flex">
        {/* Nodes list */}
        <div className="w-64 bg-white border-r overflow-y-auto">
          <div className="p-4 border-b">
            <h2 className="font-medium text-gray-900">Steps</h2>
          </div>
          <div className="p-2">
            {snapshot?.nodes.map((node, index) => (
              <button
                key={node.node_id}
                onClick={() => setSelectedNodeId(node.node_id)}
                className={`w-full text-left p-3 rounded-lg mb-1 ${
                  selectedNodeId === node.node_id
                    ? "bg-blue-50 border-blue-200 border"
                    : "hover:bg-gray-50"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-400 w-5">{index + 1}</span>
                  <span
                    className={`px-1.5 py-0.5 text-xs rounded ${
                      node.type === "start"
                        ? "bg-green-100 text-green-700"
                        : node.type === "end"
                        ? "bg-gray-100 text-gray-700"
                        : node.type === "decision"
                        ? "bg-amber-100 text-amber-700"
                        : "bg-blue-100 text-blue-700"
                    }`}
                  >
                    {node.type}
                  </span>
                </div>
                <p className="mt-1 text-sm text-gray-900 truncate">{node.title}</p>
                {comments.filter((c) => c.nodeId === node.node_id).length > 0 && (
                  <span className="text-xs text-gray-400">
                    {comments.filter((c) => c.nodeId === node.node_id).length} comment(s)
                  </span>
                )}
              </button>
            ))}
            <button
              onClick={handleAddNode}
              className="w-full p-3 text-sm text-blue-600 hover:bg-blue-50 rounded-lg border-2 border-dashed border-gray-200 hover:border-blue-200"
            >
              + Add step
            </button>
          </div>
        </div>

        {/* Node editor */}
        <div className="flex-1 overflow-y-auto">
          {selectedNode ? (
            <NodeEditor
              node={selectedNode}
              allNodes={snapshot?.nodes || []}
              onUpdate={(updates) => handleNodeUpdate(selectedNode.node_id, updates)}
              onDelete={() => handleDeleteNode(selectedNode.node_id)}
            />
          ) : (
            <div className="h-full flex items-center justify-center text-gray-500">
              Select a step to edit
            </div>
          )}
        </div>

        {/* Comments panel */}
        <div className="w-80 bg-white border-l overflow-y-auto">
          <CommentsPanel
            nodeId={selectedNodeId}
            comments={nodeComments}
            onAddComment={handleAddComment}
          />
        </div>
      </div>

      {/* Signup prompt */}
      {showSignupPrompt && !user && (
        <SignupPrompt onClose={() => setShowSignupPrompt(false)} />
      )}
    </div>
  );
}
