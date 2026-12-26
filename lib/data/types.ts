export const assignmentStatuses = [
  "NOT_STARTED",
  "IN_PROGRESS",
  "SUBMITTED",
  "UNDER_REVIEW",
  "APPROVED",
  "CHANGES_REQUESTED",
] as const;

export type AssignmentStatus = (typeof assignmentStatuses)[number];

export const projectStatuses = ["ACTIVE", "ARCHIVED"] as const;
export type ProjectStatus = (typeof projectStatuses)[number];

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
