"use client";

import type { WorkflowSnapshot } from "@/lib/workflowSpec/schema";

const STORAGE_KEY = "ff_anon_state_v1";

export interface LocalWorkflow {
  id: string;
  title: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  versions: LocalVersion[];
  comments: LocalComment[];
}

export interface LocalVersion {
  id: string;
  versionNumber: number;
  snapshot: WorkflowSnapshot;
  createdAt: string;
  diffSummary?: string;
}

export interface LocalComment {
  id: string;
  versionId: string;
  nodeId: string;
  parentId: string | null;
  body: string;
  createdAt: string;
}

export interface LocalEngagement {
  createdWorkflowsCount: number;
  publishedCount: number;
  editSessionCount: number;
  lastPromptAt: string | null;
}

export interface AnonState {
  workflows: LocalWorkflow[];
  engagement: LocalEngagement;
}

function getInitialState(): AnonState {
  return {
    workflows: [],
    engagement: {
      createdWorkflowsCount: 0,
      publishedCount: 0,
      editSessionCount: 0,
      lastPromptAt: null,
    },
  };
}

export function getAnonState(): AnonState {
  if (typeof window === "undefined") {
    return getInitialState();
  }

  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored) as AnonState;
    }
  } catch {
    // Ignore parse errors
  }

  return getInitialState();
}

export function saveAnonState(state: AnonState): void {
  if (typeof window === "undefined") return;

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors (quota exceeded, etc.)
  }
}

export function clearAnonState(): void {
  if (typeof window === "undefined") return;

  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore errors
  }
}

export function createLocalWorkflow(title: string, description: string = ""): LocalWorkflow {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    title,
    description,
    createdAt: now,
    updatedAt: now,
    versions: [],
    comments: [],
  };
}

export function addWorkflow(workflow: LocalWorkflow): void {
  const state = getAnonState();
  state.workflows.push(workflow);
  state.engagement.createdWorkflowsCount++;
  saveAnonState(state);
}

export function updateWorkflow(id: string, updates: Partial<LocalWorkflow>): void {
  const state = getAnonState();
  const index = state.workflows.findIndex((w) => w.id === id);
  if (index >= 0) {
    state.workflows[index] = {
      ...state.workflows[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    saveAnonState(state);
  }
}

export function deleteLocalWorkflow(id: string): void {
  const state = getAnonState();
  state.workflows = state.workflows.filter((w) => w.id !== id);
  saveAnonState(state);
}

export function getWorkflow(id: string): LocalWorkflow | null {
  const state = getAnonState();
  return state.workflows.find((w) => w.id === id) ?? null;
}

export function addVersion(
  workflowId: string,
  snapshot: WorkflowSnapshot,
  diffSummary?: string
): LocalVersion | null {
  const state = getAnonState();
  const workflow = state.workflows.find((w) => w.id === workflowId);
  if (!workflow) return null;

  const version: LocalVersion = {
    id: crypto.randomUUID(),
    versionNumber: workflow.versions.length + 1,
    snapshot,
    createdAt: new Date().toISOString(),
    diffSummary,
  };

  workflow.versions.push(version);
  workflow.updatedAt = new Date().toISOString();
  state.engagement.publishedCount++;

  saveAnonState(state);
  return version;
}

export function addComment(
  workflowId: string,
  versionId: string,
  nodeId: string,
  body: string,
  parentId: string | null = null
): LocalComment | null {
  const state = getAnonState();
  const workflow = state.workflows.find((w) => w.id === workflowId);
  if (!workflow) return null;

  const comment: LocalComment = {
    id: crypto.randomUUID(),
    versionId,
    nodeId,
    parentId,
    body,
    createdAt: new Date().toISOString(),
  };

  workflow.comments.push(comment);
  saveAnonState(state);
  return comment;
}

export function incrementEditSession(): void {
  const state = getAnonState();
  state.engagement.editSessionCount++;
  saveAnonState(state);
}

export function shouldShowSignupPrompt(): boolean {
  const state = getAnonState();
  const { publishedCount, editSessionCount, lastPromptAt } = state.engagement;

  // Show prompt after first publish or after 2+ meaningful actions
  if (publishedCount >= 1 || editSessionCount >= 2) {
    // Don't show too frequently - at least 5 minutes between prompts
    if (lastPromptAt) {
      const lastPrompt = new Date(lastPromptAt).getTime();
      const fiveMinutes = 5 * 60 * 1000;
      if (Date.now() - lastPrompt < fiveMinutes) {
        return false;
      }
    }
    return true;
  }

  return false;
}

export function recordPromptShown(): void {
  const state = getAnonState();
  state.engagement.lastPromptAt = new Date().toISOString();
  saveAnonState(state);
}
