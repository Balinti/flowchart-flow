export type Plan = "free" | "pro" | "studio";

export interface PlanFeatures {
  maxWorkflows: number;
  approvals: boolean;
  versionHistory: boolean;
  diffs: boolean;
  unbrandedEmbeds: boolean;
  aiCredits: number;
}

export const PLAN_FEATURES: Record<Plan, PlanFeatures> = {
  free: {
    maxWorkflows: 3,
    approvals: false,
    versionHistory: false,
    diffs: false,
    unbrandedEmbeds: false,
    aiCredits: 10,
  },
  pro: {
    maxWorkflows: 50,
    approvals: true,
    versionHistory: true,
    diffs: true,
    unbrandedEmbeds: true,
    aiCredits: 100,
  },
  studio: {
    maxWorkflows: -1, // unlimited
    approvals: true,
    versionHistory: true,
    diffs: true,
    unbrandedEmbeds: true,
    aiCredits: 1000,
  },
};

export function getPlanFeatures(plan: Plan | null | undefined): PlanFeatures {
  return PLAN_FEATURES[plan ?? "free"];
}

export function canCreateWorkflow(plan: Plan | null | undefined, currentCount: number): boolean {
  const features = getPlanFeatures(plan);
  if (features.maxWorkflows === -1) return true;
  return currentCount < features.maxWorkflows;
}

export function canAccessFeature(plan: Plan | null | undefined, feature: keyof Omit<PlanFeatures, "maxWorkflows" | "aiCredits">): boolean {
  return getPlanFeatures(plan)[feature];
}

export function getRequiredPlan(feature: keyof Omit<PlanFeatures, "maxWorkflows" | "aiCredits">): Plan {
  if (PLAN_FEATURES.free[feature]) return "free";
  if (PLAN_FEATURES.pro[feature]) return "pro";
  return "studio";
}
