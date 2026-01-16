"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  createLocalWorkflow,
  addWorkflow,
  addVersion,
  incrementEditSession,
} from "@/lib/storage/anon";
import { parseInput } from "@/lib/workflowSpec/parser";
import type { WorkflowSnapshot } from "@/lib/workflowSpec/schema";

interface ImportModalProps {
  onClose: () => void;
  onComplete: () => void;
  isAuthenticated: boolean;
}

export function ImportModal({ onClose, onComplete, isAuthenticated }: ImportModalProps) {
  const [title, setTitle] = useState("");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [useAI, setUseAI] = useState(true);
  const router = useRouter();

  const handleImport = async () => {
    if (!title.trim() || !input.trim()) {
      setError("Please provide a title and content");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      let snapshot: WorkflowSnapshot;

      if (useAI) {
        // Try AI parsing
        const response = await fetch("/api/ai/parse", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ input }),
        });

        const data = await response.json();
        if (data.error) {
          throw new Error(data.error);
        }
        snapshot = data.snapshot;
      } else {
        // Use deterministic parser
        snapshot = parseInput(input);
      }

      if (isAuthenticated) {
        // Create workflow via API
        const workflowResponse = await fetch("/api/workflows", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: title.trim(), description: "" }),
        });

        const workflowData = await workflowResponse.json();
        if (workflowData.error) {
          throw new Error(workflowData.error);
        }

        // Publish initial version
        await fetch(`/api/workflows/${workflowData.workflow.id}/publish`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ snapshot }),
        });

        router.push(`/app/workflows/${workflowData.workflow.id}`);
      } else {
        // Create locally
        const workflow = createLocalWorkflow(title.trim());
        addWorkflow(workflow);
        addVersion(workflow.id, snapshot);
        incrementEditSession();

        router.push(`/app/workflows/${workflow.id}`);
      }

      onComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to import");
      setLoading(false);
    }
  };

  const sampleMarkdown = `# Employee Onboarding

## Day 1
1. Welcome meeting with HR
2. Set up workstation
3. Review company policies
4. Meet team members

## Day 2
- Complete security training
- Set up email and accounts
- Is background check complete?
  - Yes: Proceed to Day 3
  - No: Schedule follow-up

## Day 3
1. Begin role-specific training
2. Assign first project
3. Schedule 30-day review`;

  const sampleCSV = `step,title,owner,decision,next_yes,next_no
1,Receive order,Sales Team,no,,
2,Check inventory,Warehouse,yes,3,5
3,Pick and pack,Warehouse,no,,
4,Ship order,Logistics,no,,
5,Order from supplier,Procurement,no,,`;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col">
        <div className="p-6 border-b">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-gray-900">Import SOP</h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600"
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          {error && (
            <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
              {error}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Workflow Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Employee Onboarding Process"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                SOP Content (Markdown or CSV)
              </label>
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Paste your checklist or SOP here..."
                rows={12}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono text-sm"
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="useAI"
                checked={useAI}
                onChange={(e) => setUseAI(e.target.checked)}
                className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
              />
              <label htmlFor="useAI" className="text-sm text-gray-600">
                Use AI parsing (if available)
              </label>
            </div>

            <div className="bg-gray-50 rounded-lg p-4">
              <h3 className="text-sm font-medium text-gray-900 mb-2">Examples</h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTitle("Employee Onboarding");
                    setInput(sampleMarkdown);
                  }}
                  className="text-sm text-blue-600 hover:underline"
                >
                  Load Markdown example
                </button>
                <span className="text-gray-300">|</span>
                <button
                  type="button"
                  onClick={() => {
                    setTitle("Order Fulfillment");
                    setInput(sampleCSV);
                  }}
                  className="text-sm text-blue-600 hover:underline"
                >
                  Load CSV example
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="p-6 border-t bg-gray-50 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-600 hover:text-gray-900"
          >
            Cancel
          </button>
          <button
            onClick={handleImport}
            disabled={loading || !title.trim() || !input.trim()}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? "Importing..." : "Import & Create"}
          </button>
        </div>
      </div>
    </div>
  );
}
