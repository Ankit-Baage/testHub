export const assignmentStatuses = [
  "NOT_STARTED",
  "IN_PROGRESS",
  "SUBMITTED",
  "UNDER_REVIEW",
  "APPROVED",
  "CHANGES_REQUESTED",
] as const;

export type AssignmentStatus = (typeof assignmentStatuses)[number];

// Status options shown in the "Change status" modal: every status except the
// one currently shown in the table, in workflow order.
export function assignmentOtherStatuses(current: AssignmentStatus): AssignmentStatus[] {
  return assignmentStatuses.filter((status) => status !== current);
}

// APPROVED marks an assignment as completed; the completion date is stored in due_date.
export const assignmentCompletedStatus: AssignmentStatus = "APPROVED";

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
