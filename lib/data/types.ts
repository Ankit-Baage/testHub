export const assignmentStatuses = [
  "NOT_STARTED",
  "IN_PROGRESS",
  "SUBMITTED",
  "UNDER_REVIEW",
  "APPROVED",
  "CHANGES_REQUESTED",
] as const;

export type AssignmentStatus = (typeof assignmentStatuses)[number];

export const assignmentExecutionModes = ["LOCAL", "CI"] as const;
export type AssignmentExecutionMode = (typeof assignmentExecutionModes)[number];
export const assignmentExecutionModeLabels: Record<AssignmentExecutionMode, string> = {
  LOCAL: "Local run",
  CI: "GitHub Actions",
};

export const testingTypes = [
  "UNIT",
  "INTEGRATION",
  "SYSTEM_E2E",
  "ACCEPTANCE",
  "REGRESSION",
  "SMOKE",
  "PERFORMANCE",
  "SECURITY",
  "USABILITY_ACCESSIBILITY",
  "COMPATIBILITY",
] as const;
export type TestingType = (typeof testingTypes)[number];
export type TestingAssignmentStatus = "ASSIGNED" | "IN_PROGRESS" | "UNDER_REVIEW" | "CHANGES_REQUESTED" | "APPROVED";
export const testingTypeLabels: Record<TestingType, string> = {
  UNIT: "Unit",
  INTEGRATION: "Integration",
  SYSTEM_E2E: "System / end-to-end",
  ACCEPTANCE: "Acceptance",
  REGRESSION: "Regression",
  SMOKE: "Smoke",
  PERFORMANCE: "Performance",
  SECURITY: "Security",
  USABILITY_ACCESSIBILITY: "Usability / accessibility",
  COMPATIBILITY: "Compatibility",
};

// Status options shown in the "Change status" modal: every status except the
// one currently shown in the table, in workflow order.
export function assignmentOtherStatuses(current: AssignmentStatus): AssignmentStatus[] {
  return assignmentStatuses.filter((status) => status !== current);
}

// APPROVED marks an assignment as completed; the completion date is stored in due_date.
export const assignmentCompletedStatus: AssignmentStatus = "APPROVED";

export const projectStatuses = ["ACTIVE", "ARCHIVED"] as const;
export type ProjectStatus = (typeof projectStatuses)[number];

// Assignment categories are independent work streams and do not come from a
// project-level phase.
export const workAssignmentPhases = ["DESIGN", "FRONTEND", "BACKEND", "TESTING"] as const;
export type WorkAssignmentPhase = (typeof workAssignmentPhases)[number];
export const moduleAssignmentPhases = workAssignmentPhases;
export type ModuleAssignmentPhase = WorkAssignmentPhase;
export const modulePhases = ["PLANNING", "DESIGN", "PROGRAMMING", "TESTING", "COMPLETE"] as const;
export type ModulePhase = (typeof modulePhases)[number];

export const modulePhaseLabels: Record<string, string> = {
  PLANNING: "Planning",
  DESIGN: "Design",
  PROGRAMMING: "Programming",
  TESTING: "Testing",
  COMPLETE: "Complete",
};

export const moduleAssignmentPhaseLabels: Record<ModuleAssignmentPhase, string> = {
  DESIGN: "Design",
  FRONTEND: "Frontend",
  BACKEND: "Backend",
  TESTING: "Testing",
};

export function isAssignmentStatus(value: string): value is AssignmentStatus {
  return (assignmentStatuses as readonly string[]).includes(value);
}

export function formatStatus(status: string): string {
  return status
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
