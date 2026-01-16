"use client";

import type { WorkflowNode } from "@/lib/workflowSpec/schema";

interface NodeEditorProps {
  node: WorkflowNode;
  allNodes: WorkflowNode[];
  onUpdate: (updates: Partial<WorkflowNode>) => void;
  onDelete: () => void;
}

export function NodeEditor({ node, allNodes, onUpdate, onDelete }: NodeEditorProps) {
  const otherNodes = allNodes.filter((n) => n.node_id !== node.node_id);

  return (
    <div className="p-6 max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold text-gray-900">Edit Step</h2>
        {node.type !== "start" && node.type !== "end" && (
          <button
            onClick={onDelete}
            className="text-red-600 hover:text-red-700 text-sm"
          >
            Delete step
          </button>
        )}
      </div>

      <div className="space-y-4">
        {/* Type */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Type
          </label>
          <select
            value={node.type}
            onChange={(e) => onUpdate({ type: e.target.value as WorkflowNode["type"] })}
            disabled={node.type === "start" || node.type === "end"}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
          >
            <option value="start">Start</option>
            <option value="step">Step</option>
            <option value="decision">Decision</option>
            <option value="end">End</option>
          </select>
        </div>

        {/* Title */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Title
          </label>
          <input
            type="text"
            value={node.title}
            onChange={(e) => onUpdate({ title: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        {/* Description */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Description
          </label>
          <textarea
            value={node.description || ""}
            onChange={(e) => onUpdate({ description: e.target.value })}
            rows={3}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            placeholder="Optional description..."
          />
        </div>

        {/* Owner */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Owner
          </label>
          <input
            type="text"
            value={node.owner || ""}
            onChange={(e) => onUpdate({ owner: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            placeholder="Who is responsible for this step?"
          />
        </div>

        {/* Inputs */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Inputs (one per line)
          </label>
          <textarea
            value={node.inputs?.join("\n") || ""}
            onChange={(e) =>
              onUpdate({
                inputs: e.target.value.split("\n").filter((s) => s.trim()),
              })
            }
            rows={2}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            placeholder="What inputs are needed?"
          />
        </div>

        {/* Outputs */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Outputs (one per line)
          </label>
          <textarea
            value={node.outputs?.join("\n") || ""}
            onChange={(e) =>
              onUpdate({
                outputs: e.target.value.split("\n").filter((s) => s.trim()),
              })
            }
            rows={2}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            placeholder="What outputs are produced?"
          />
        </div>

        {/* Next step(s) */}
        {node.type === "decision" ? (
          <>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Yes/True branch
              </label>
              <select
                value={node.yes_next || ""}
                onChange={(e) => onUpdate({ yes_next: e.target.value || null })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">None (end)</option>
                {otherNodes.map((n) => (
                  <option key={n.node_id} value={n.node_id}>
                    {n.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                No/False branch
              </label>
              <select
                value={node.no_next || ""}
                onChange={(e) => onUpdate({ no_next: e.target.value || null })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">None (end)</option>
                {otherNodes.map((n) => (
                  <option key={n.node_id} value={n.node_id}>
                    {n.title}
                  </option>
                ))}
              </select>
            </div>
          </>
        ) : node.type !== "end" ? (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Next step
            </label>
            <select
              value={node.next || ""}
              onChange={(e) => onUpdate({ next: e.target.value || null })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">None (end)</option>
              {otherNodes.map((n) => (
                <option key={n.node_id} value={n.node_id}>
                  {n.title}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>
    </div>
  );
}
