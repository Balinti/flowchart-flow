"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  getAnonState,
  createLocalWorkflow,
  addWorkflow,
  deleteLocalWorkflow,
  type LocalWorkflow,
} from "@/lib/storage/anon";
import { SignupPrompt } from "@/components/SignupPrompt";
import { ImportModal } from "@/components/ImportModal";

interface Workflow {
  id: string;
  title: string;
  description: string;
  created_at: string;
  updated_at: string;
  workflow_versions?: { id: string; version_number: number }[];
}

export default function AppPage() {
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [workflows, setWorkflows] = useState<(Workflow | LocalWorkflow)[]>([]);
  const [showImport, setShowImport] = useState(false);
  const [showSignupPrompt, setShowSignupPrompt] = useState(false);
  const [newTitle, setNewTitle] = useState("");

  const loadWorkflows = useCallback(async () => {
    if (user) {
      // Fetch from API
      const response = await fetch("/api/workflows");
      const data = await response.json();
      if (data.workflows) {
        setWorkflows(data.workflows);
      }
    } else {
      // Load from localStorage
      const state = getAnonState();
      setWorkflows(state.workflows);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    const supabase = createClient();

    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    loadWorkflows();
  }, [user, loadWorkflows]);

  const handleCreateWorkflow = async () => {
    if (!newTitle.trim()) return;

    if (user) {
      // Create via API
      const response = await fetch("/api/workflows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTitle.trim(), description: "" }),
      });
      const data = await response.json();
      if (data.workflow) {
        setWorkflows([data.workflow, ...workflows]);
      }
    } else {
      // Create locally
      const workflow = createLocalWorkflow(newTitle.trim());
      addWorkflow(workflow);
      setWorkflows([workflow, ...workflows]);
    }

    setNewTitle("");
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this workflow?")) return;

    if (user) {
      await fetch(`/api/workflows/${id}`, { method: "DELETE" });
    } else {
      deleteLocalWorkflow(id);
    }

    setWorkflows(workflows.filter((w) => w.id !== id));
  };

  const handleImportComplete = () => {
    setShowImport(false);
    loadWorkflows();

    // Check if we should show signup prompt
    if (!user) {
      const state = getAnonState();
      if (state.engagement.createdWorkflowsCount >= 2) {
        setShowSignupPrompt(true);
      }
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="border-b bg-white sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link href="/" className="flex items-center gap-2">
              <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                </svg>
              </div>
              <span className="text-xl font-bold text-gray-900">FlowChart Flow</span>
            </Link>

            <nav className="flex items-center gap-4">
              {user ? (
                <>
                  <Link href="/account" className="text-gray-600 hover:text-gray-900">
                    Account
                  </Link>
                  <span className="text-sm text-gray-500">{user.email}</span>
                </>
              ) : (
                <>
                  <span className="text-sm text-amber-600 bg-amber-50 px-2 py-1 rounded">
                    Anonymous mode
                  </span>
                  <Link
                    href="/auth/sign-in"
                    className="text-gray-600 hover:text-gray-900"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/auth/sign-up"
                    className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    Save progress
                  </Link>
                </>
              )}
            </nav>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-4 mb-8">
          <div className="flex-1 flex gap-2">
            <input
              type="text"
              placeholder="New workflow title..."
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreateWorkflow()}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <button
              onClick={handleCreateWorkflow}
              disabled={!newTitle.trim()}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Create
            </button>
          </div>
          <button
            onClick={() => setShowImport(true)}
            className="px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors flex items-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            Import SOP
          </button>
        </div>

        {/* Workflows list */}
        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full mx-auto"></div>
            <p className="mt-4 text-gray-500">Loading workflows...</p>
          </div>
        ) : workflows.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl border border-gray-200">
            <svg className="w-12 h-12 text-gray-300 mx-auto mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No workflows yet</h3>
            <p className="text-gray-500 mb-4">Create your first workflow or import an existing SOP</p>
            <button
              onClick={() => setShowImport(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
              Import your first SOP
            </button>
          </div>
        ) : (
          <div className="grid gap-4">
            {workflows.map((workflow) => (
              <div
                key={workflow.id}
                className="bg-white rounded-xl border border-gray-200 p-6 hover:border-gray-300 transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <Link
                      href={`/app/workflows/${workflow.id}`}
                      className="text-lg font-medium text-gray-900 hover:text-blue-600"
                    >
                      {workflow.title}
                    </Link>
                    {workflow.description && (
                      <p className="mt-1 text-gray-500 truncate">{workflow.description}</p>
                    )}
                    <div className="mt-2 flex items-center gap-4 text-sm text-gray-400">
                      <span>
                        {"createdAt" in workflow
                          ? new Date(workflow.createdAt).toLocaleDateString()
                          : new Date(workflow.created_at).toLocaleDateString()}
                      </span>
                      <span>
                        {"versions" in workflow
                          ? `${workflow.versions?.length || 0} version(s)`
                          : `${workflow.workflow_versions?.length || 0} version(s)`}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/app/workflows/${workflow.id}`}
                      className="px-3 py-1 text-sm text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                    >
                      Edit
                    </Link>
                    <button
                      onClick={() => handleDelete(workflow.id)}
                      className="px-3 py-1 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Workflow limit warning for anonymous users */}
        {!user && workflows.length >= 3 && (
          <div className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-lg">
            <p className="text-amber-800">
              You&apos;ve reached the free limit of 3 workflows.{" "}
              <Link href="/auth/sign-up" className="font-medium underline">
                Sign up
              </Link>{" "}
              to save your progress and create more.
            </p>
          </div>
        )}
      </main>

      {/* Import Modal */}
      {showImport && (
        <ImportModal
          onClose={() => setShowImport(false)}
          onComplete={handleImportComplete}
          isAuthenticated={!!user}
        />
      )}

      {/* Signup Prompt */}
      {showSignupPrompt && (
        <SignupPrompt onClose={() => setShowSignupPrompt(false)} />
      )}
    </div>
  );
}
