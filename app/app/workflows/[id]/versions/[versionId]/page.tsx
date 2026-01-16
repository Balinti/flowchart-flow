"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { getWorkflow, type LocalWorkflow } from "@/lib/storage/anon";
import type { WorkflowSnapshot, WorkflowNode } from "@/lib/workflowSpec/schema";
import { DiffViewer } from "@/components/DiffViewer";
import { ApprovalsPanel } from "@/components/ApprovalsPanel";
import { AuditLog } from "@/components/AuditLog";

type Tab = "snapshot" | "diff" | "approvals" | "audit";

interface DiffJson {
  items: {
    type: "added" | "removed" | "modified";
    node_id: string;
    field?: string;
    old_value?: unknown;
    new_value?: unknown;
  }[];
}

interface DBWorkflow {
  id: string;
  title: string;
  workspace_id: string;
  workflow_versions: {
    id: string;
    version_number: number;
    status: string;
    snapshot_json: WorkflowSnapshot;
    diff_json: DiffJson | null;
    diff_summary: string;
    created_at: string;
  }[];
}

export default function VersionViewPage() {
  const params = useParams();
  const workflowId = params.id as string;
  const versionId = params.versionId as string;

  const [user, setUser] = useState<{ id: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [workflow, setWorkflow] = useState<DBWorkflow | LocalWorkflow | null>(null);
  const [currentTab, setCurrentTab] = useState<Tab>("snapshot");
  const [plan, setPlan] = useState<string>("free");

  const loadData = useCallback(async () => {
    if (user) {
      // Fetch from API
      const response = await fetch(`/api/workflows/${workflowId}`);
      const data = await response.json();
      if (data.workflow) {
        setWorkflow(data.workflow);
      }
    } else {
      // Load from localStorage
      const localWorkflow = getWorkflow(workflowId);
      if (localWorkflow) {
        setWorkflow(localWorkflow);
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
    loadData();
  }, [user, loadData]);

  useEffect(() => {
    // Load subscription plan if authenticated
    if (user && workflow && "workspace_id" in workflow) {
      const supabase = createClient();
      supabase
        .from("subscriptions")
        .select("plan")
        .eq("workspace_id", (workflow as DBWorkflow).workspace_id)
        .single()
        .then(({ data }) => {
          if (data) setPlan(data.plan);
        });
    }
  }, [user, workflow]);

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

  // Get version data
  const versions =
    "workflow_versions" in workflow
      ? (workflow as DBWorkflow).workflow_versions
      : (workflow as LocalWorkflow).versions.map((v) => ({
          id: v.id,
          version_number: v.versionNumber,
          status: "published",
          snapshot_json: v.snapshot,
          diff_json: null,
          diff_summary: v.diffSummary || "No changes",
          created_at: v.createdAt,
        }));

  const currentVersion = versions.find((v) => v.id === versionId);
  const previousVersion = versions.find(
    (v) => v.version_number === (currentVersion?.version_number || 0) - 1
  );

  if (!currentVersion) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-bold text-gray-900 mb-2">Version not found</h2>
          <Link href={`/app/workflows/${workflowId}`} className="text-blue-600 hover:underline">
            Back to workflow
          </Link>
        </div>
      </div>
    );
  }

  const workflowTitle = "title" in workflow ? workflow.title : "";
  const canAccessDiffs = plan !== "free";
  const canAccessApprovals = plan !== "free";

  const tabs: { id: Tab; label: string; locked?: boolean }[] = [
    { id: "snapshot", label: "Snapshot" },
    { id: "diff", label: "Changes", locked: !canAccessDiffs },
    { id: "approvals", label: "Approvals", locked: !canAccessApprovals },
    { id: "audit", label: "Audit" },
  ];

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="border-b bg-white sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-4">
              <Link
                href={`/app/workflows/${workflowId}`}
                className="text-gray-400 hover:text-gray-600"
              >
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
              </Link>
              <div>
                <h1 className="font-semibold text-gray-900">{workflowTitle}</h1>
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-gray-500">Version {currentVersion.version_number}</span>
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-medium ${
                      currentVersion.status === "approved"
                        ? "bg-green-100 text-green-700"
                        : currentVersion.status === "draft"
                        ? "bg-gray-100 text-gray-700"
                        : "bg-blue-100 text-blue-700"
                    }`}
                  >
                    {currentVersion.status}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {versions.map((v) => (
                <Link
                  key={v.id}
                  href={`/app/workflows/${workflowId}/versions/${v.id}`}
                  className={`px-3 py-1 text-sm rounded-lg ${
                    v.id === versionId
                      ? "bg-blue-600 text-white"
                      : "text-gray-600 hover:bg-gray-100"
                  }`}
                >
                  v{v.version_number}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* Tabs */}
      <div className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="flex gap-6">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => !tab.locked && setCurrentTab(tab.id)}
                className={`py-3 border-b-2 text-sm font-medium transition-colors ${
                  currentTab === tab.id
                    ? "border-blue-600 text-blue-600"
                    : tab.locked
                    ? "border-transparent text-gray-400 cursor-not-allowed"
                    : "border-transparent text-gray-500 hover:text-gray-700"
                }`}
                title={tab.locked ? "Upgrade to Pro to access this feature" : undefined}
              >
                {tab.label}
                {tab.locked && (
                  <span className="ml-1 text-xs bg-gray-100 px-1 rounded">Pro</span>
                )}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Content */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {currentTab === "snapshot" && (
          <SnapshotView snapshot={currentVersion.snapshot_json} />
        )}

        {currentTab === "diff" && (
          canAccessDiffs ? (
            <DiffViewer
              current={currentVersion.snapshot_json}
              previous={previousVersion?.snapshot_json}
              diffJson={currentVersion.diff_json}
              summary={currentVersion.diff_summary}
            />
          ) : (
            <UpgradePrompt feature="version diffs" />
          )
        )}

        {currentTab === "approvals" && (
          canAccessApprovals ? (
            <ApprovalsPanel versionId={versionId} />
          ) : (
            <UpgradePrompt feature="approvals" />
          )
        )}

        {currentTab === "audit" && (
          <AuditLog workflowId={workflowId} versionId={versionId} />
        )}
      </main>
    </div>
  );
}

function SnapshotView({ snapshot }: { snapshot: WorkflowSnapshot }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-4">Workflow Snapshot</h2>
      <p className="text-sm text-gray-500 mb-6">
        Created {new Date(snapshot.metadata.created_at).toLocaleString()}
      </p>

      <div className="space-y-4">
        {snapshot.nodes.map((node, index) => (
          <NodeCard key={node.node_id} node={node} index={index} />
        ))}
      </div>
    </div>
  );
}

function NodeCard({ node, index }: { node: WorkflowNode; index: number }) {
  return (
    <div className="border border-gray-200 rounded-lg p-4">
      <div className="flex items-center gap-3 mb-2">
        <span className="text-xs text-gray-400 font-mono">#{index + 1}</span>
        <span
          className={`px-2 py-0.5 text-xs rounded font-medium ${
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
        <h3 className="font-medium text-gray-900">{node.title}</h3>
      </div>

      {node.description && (
        <p className="text-sm text-gray-600 mb-2">{node.description}</p>
      )}

      <div className="flex flex-wrap gap-4 text-xs text-gray-500">
        {node.owner && <span>Owner: {node.owner}</span>}
        {node.inputs && node.inputs.length > 0 && (
          <span>Inputs: {node.inputs.join(", ")}</span>
        )}
        {node.outputs && node.outputs.length > 0 && (
          <span>Outputs: {node.outputs.join(", ")}</span>
        )}
      </div>
    </div>
  );
}

function UpgradePrompt({ feature }: { feature: string }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
      <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
        <svg className="w-8 h-8 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
        </svg>
      </div>
      <h3 className="text-lg font-semibold text-gray-900 mb-2">
        Upgrade to access {feature}
      </h3>
      <p className="text-gray-600 mb-6">
        This feature is available on Pro and Studio plans.
      </p>
      <Link
        href="/pricing"
        className="inline-block px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
      >
        View plans
      </Link>
    </div>
  );
}
