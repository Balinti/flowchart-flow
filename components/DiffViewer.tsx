"use client";

import type { WorkflowSnapshot } from "@/lib/workflowSpec/schema";

interface DiffItem {
  type: "added" | "removed" | "modified";
  node_id: string;
  field?: string;
  old_value?: unknown;
  new_value?: unknown;
}

interface DiffViewerProps {
  current: WorkflowSnapshot;
  previous: WorkflowSnapshot | undefined;
  diffJson: { items: DiffItem[] } | null;
  summary: string;
}

export function DiffViewer({ current, previous, diffJson, summary }: DiffViewerProps) {
  if (!previous) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Changes</h2>
        <p className="text-gray-500">This is the first version. No previous version to compare.</p>
      </div>
    );
  }

  const items = diffJson?.items || [];

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-900">Changes</h2>
        <span className="text-sm text-gray-500">{summary}</span>
      </div>

      {items.length === 0 ? (
        <p className="text-gray-500">No changes detected.</p>
      ) : (
        <div className="space-y-4">
          {items.map((item, index) => {
            const currentNode = current.nodes.find((n) => n.node_id === item.node_id);
            const previousNode = previous.nodes.find((n) => n.node_id === item.node_id);
            const node = currentNode || previousNode;

            return (
              <div
                key={index}
                className={`p-4 rounded-lg border ${
                  item.type === "added"
                    ? "bg-green-50 border-green-200"
                    : item.type === "removed"
                    ? "bg-red-50 border-red-200"
                    : "bg-amber-50 border-amber-200"
                }`}
              >
                <div className="flex items-center gap-2 mb-2">
                  <span
                    className={`px-2 py-0.5 text-xs font-medium rounded ${
                      item.type === "added"
                        ? "bg-green-100 text-green-700"
                        : item.type === "removed"
                        ? "bg-red-100 text-red-700"
                        : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    {item.type}
                  </span>
                  <span className="font-medium text-gray-900">
                    {node?.title || "Unknown node"}
                  </span>
                  {item.field && (
                    <span className="text-sm text-gray-500">
                      ({item.field})
                    </span>
                  )}
                </div>

                {item.type === "modified" && (
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-gray-500">Previous:</span>
                      <pre className="mt-1 p-2 bg-white rounded border text-gray-700 overflow-x-auto">
                        {JSON.stringify(item.old_value, null, 2)}
                      </pre>
                    </div>
                    <div>
                      <span className="text-gray-500">Current:</span>
                      <pre className="mt-1 p-2 bg-white rounded border text-gray-700 overflow-x-auto">
                        {JSON.stringify(item.new_value, null, 2)}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
