"use client";

import { useState, useEffect } from "react";
import { useParams, useSearchParams } from "next/navigation";
import type { WorkflowSnapshot, WorkflowNode } from "@/lib/workflowSpec/schema";

interface EmbedData {
  workflow: {
    id: string;
    title: string;
    description: string;
  };
  version: {
    id: string;
    version_number: number;
    status: string;
    snapshot_json: WorkflowSnapshot;
    diff_summary: string;
    created_at: string;
  } | null;
  auditHighlights: {
    type: string;
    payload: Record<string, unknown>;
    created_at: string;
  }[];
  showBranding: boolean;
}

export default function EmbedPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const workflowId = params.workflowId as string;
  const token = searchParams.get("t");
  const versionId = searchParams.get("v");

  const [data, setData] = useState<EmbedData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentNodeIndex, setCurrentNodeIndex] = useState(0);

  useEffect(() => {
    if (!token) {
      setError("Missing token");
      setLoading(false);
      return;
    }

    loadEmbed();
  }, [workflowId, token, versionId]);

  const loadEmbed = async () => {
    try {
      const url = new URL(`/api/embed/${workflowId}`, window.location.origin);
      url.searchParams.set("t", token!);
      if (versionId) url.searchParams.set("v", versionId);

      const response = await fetch(url.toString());
      const result = await response.json();

      if (result.error) {
        setError(result.error);
      } else {
        setData(result);
      }
    } catch {
      setError("Failed to load workflow");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center p-4">
        <div className="text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h2 className="text-lg font-semibold text-gray-900 mb-2">Unable to load workflow</h2>
          <p className="text-gray-500">{error}</p>
        </div>
      </div>
    );
  }

  if (!data || !data.version) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center p-4">
        <div className="text-center">
          <h2 className="text-lg font-semibold text-gray-900 mb-2">No version available</h2>
          <p className="text-gray-500">This workflow has no published versions.</p>
        </div>
      </div>
    );
  }

  const { workflow, version, auditHighlights, showBranding } = data;
  const nodes = version.snapshot_json.nodes;
  const currentNode = nodes[currentNodeIndex];

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Header */}
      <header className="border-b px-4 py-3 flex items-center justify-between">
        <div>
          <h1 className="font-semibold text-gray-900">{workflow.title}</h1>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <span>Version {version.version_number}</span>
            <span
              className={`px-1.5 py-0.5 text-xs rounded ${
                version.status === "approved"
                  ? "bg-green-100 text-green-700"
                  : "bg-blue-100 text-blue-700"
              }`}
            >
              {version.status}
            </span>
          </div>
        </div>
        <div className="text-sm text-gray-400">
          {new Date(version.created_at).toLocaleDateString()}
        </div>
      </header>

      {/* Main content */}
      <div className="flex-1 flex">
        {/* Steps sidebar */}
        <div className="w-64 border-r overflow-y-auto bg-gray-50">
          <div className="p-2">
            {nodes.map((node, index) => (
              <button
                key={node.node_id}
                onClick={() => setCurrentNodeIndex(index)}
                className={`w-full text-left p-3 rounded-lg mb-1 ${
                  currentNodeIndex === index
                    ? "bg-blue-100 border-blue-200 border"
                    : "hover:bg-gray-100"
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
              </button>
            ))}
          </div>
        </div>

        {/* Current step detail */}
        <div className="flex-1 p-6 overflow-y-auto">
          {currentNode && (
            <StepDetail
              node={currentNode}
              index={currentNodeIndex}
              total={nodes.length}
              onPrevious={() => setCurrentNodeIndex(Math.max(0, currentNodeIndex - 1))}
              onNext={() => setCurrentNodeIndex(Math.min(nodes.length - 1, currentNodeIndex + 1))}
            />
          )}

          {/* Audit highlights */}
          {auditHighlights.length > 0 && (
            <div className="mt-8 p-4 bg-gray-50 rounded-lg">
              <h3 className="text-sm font-medium text-gray-700 mb-3">Recent Activity</h3>
              <div className="space-y-2">
                {auditHighlights.slice(0, 5).map((event, index) => (
                  <div key={index} className="flex items-center gap-2 text-sm">
                    <div className="w-1.5 h-1.5 bg-blue-500 rounded-full"></div>
                    <span className="text-gray-600">
                      {event.type.split(".").map(
                        (s) => s.charAt(0).toUpperCase() + s.slice(1)
                      ).join(" ")}
                    </span>
                    <span className="text-gray-400 text-xs">
                      {new Date(event.created_at).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer branding */}
      {showBranding && (
        <footer className="border-t px-4 py-2 text-center text-sm text-gray-400">
          Powered by{" "}
          <a
            href="https://flowchart-flow.vercel.app"
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-500 hover:underline"
          >
            FlowChart Flow
          </a>
        </footer>
      )}
    </div>
  );
}

function StepDetail({
  node,
  index,
  total,
  onPrevious,
  onNext,
}: {
  node: WorkflowNode;
  index: number;
  total: number;
  onPrevious: () => void;
  onNext: () => void;
}) {
  return (
    <div>
      {/* Navigation */}
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={onPrevious}
          disabled={index === 0}
          className="px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Previous
        </button>
        <span className="text-sm text-gray-500">
          Step {index + 1} of {total}
        </span>
        <button
          onClick={onNext}
          disabled={index === total - 1}
          className="px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Next
        </button>
      </div>

      {/* Step content */}
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <div className="flex items-center gap-3 mb-4">
          <span
            className={`px-2 py-1 text-sm rounded font-medium ${
              node.type === "start"
                ? "bg-green-100 text-green-700"
                : node.type === "end"
                ? "bg-gray-100 text-gray-700"
                : node.type === "decision"
                ? "bg-amber-100 text-amber-700"
                : "bg-blue-100 text-blue-700"
            }`}
          >
            {node.type.charAt(0).toUpperCase() + node.type.slice(1)}
          </span>
          {node.owner && (
            <span className="text-sm text-gray-500">Assigned to: {node.owner}</span>
          )}
        </div>

        <h2 className="text-xl font-semibold text-gray-900 mb-2">{node.title}</h2>

        {node.description && (
          <p className="text-gray-600 mb-4">{node.description}</p>
        )}

        {(node.inputs?.length || node.outputs?.length) && (
          <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t">
            {node.inputs && node.inputs.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-gray-700 mb-2">Inputs</h4>
                <ul className="space-y-1">
                  {node.inputs.map((input, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm text-gray-600">
                      <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                      {input}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {node.outputs && node.outputs.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-gray-700 mb-2">Outputs</h4>
                <ul className="space-y-1">
                  {node.outputs.map((output, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm text-gray-600">
                      <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      {output}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {node.type === "decision" && (
          <div className="mt-4 pt-4 border-t">
            <h4 className="text-sm font-medium text-gray-700 mb-2">Decision Paths</h4>
            <div className="flex gap-4">
              <div className="flex-1 p-3 bg-green-50 rounded-lg">
                <span className="text-sm font-medium text-green-700">Yes / True</span>
              </div>
              <div className="flex-1 p-3 bg-red-50 rounded-lg">
                <span className="text-sm font-medium text-red-700">No / False</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
