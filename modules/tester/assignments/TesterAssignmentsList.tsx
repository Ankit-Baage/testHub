import { ClipboardCheck } from "lucide-react";
import { PageHeader } from "../../../components/ui/PageHeader";
import { MyAssignmentsTable, type MyAssignmentItem } from "./MyAssignmentsTable";
import { listModuleAssignmentsForUser, listProjectAssignmentsForUser } from "../../../lib/data/assignments";
import { listTestingAssignmentsForUser } from "../../../lib/data/testing-assignments";
import { assignmentDetailHref } from "../../../lib/data/assignment-route";

export async function TesterAssignmentsList({ user }: { user: { id: string; role: string } }) {
  const [moduleAssignments, projectAssignments, testingAssignments] = await Promise.all([
    listModuleAssignmentsForUser(Number(user.id)),
    listProjectAssignmentsForUser(Number(user.id)),
    listTestingAssignmentsForUser(user),
  ]);
  const rows: MyAssignmentItem[] = [
    ...moduleAssignments.filter((assignment) => assignment.isActive).map((assignment) => ({
      id: assignment.publicId, href: assignmentDetailHref(assignment.publicId),
      projectName: assignment.projectName, projectCode: assignment.projectCode,
      workName: assignment.moduleName, workCode: assignment.moduleCode,
      executionMode: assignment.executionMode, assignedAt: assignment.createdAt.toISOString().slice(0, 10),
      dueDate: assignment.dueDate, status: assignment.status, assignedBy: assignment.assignedByName,
    })),
    ...projectAssignments.filter((assignment) => assignment.isActive).map((assignment) => ({
      id: assignment.publicId, href: assignmentDetailHref(assignment.publicId),
      projectName: assignment.projectName, projectCode: assignment.projectCode,
      workName: "Whole project", workCode: "",
      executionMode: assignment.executionMode, assignedAt: assignment.createdAt.toISOString().slice(0, 10),
      dueDate: assignment.dueDate, status: assignment.status, assignedBy: assignment.assignedByName,
    })),
    ...testingAssignments.map((assignment) => ({
      id: assignment.publicId, href: assignmentDetailHref(assignment.publicId),
      projectName: assignment.projectName, projectCode: assignment.projectCode,
      workName: assignment.scope === "PROJECT" ? "Whole project" : assignment.moduleName ?? "Module",
      workCode: assignment.scope === "MODULE" ? assignment.moduleCode ?? "" : "",
      executionMode: assignment.executionMode, assignedAt: assignment.createdAt.toISOString().slice(0, 10),
      dueDate: assignment.dueDate, status: assignment.status, assignedBy: assignment.assignedByName,
    })),
  ].sort((a, b) => b.id - a.id);

  const openCount = rows.filter((row) => !["APPROVED", "SUBMITTED", "UNDER_REVIEW"].includes(row.status)).length;
  const reviewCount = rows.filter((row) => ["SUBMITTED", "UNDER_REVIEW"].includes(row.status)).length;

  return <main className="space-y-6">
    <PageHeader title="Assignments" description="Your assigned work, due dates, and the selected local or CI process." icon={ClipboardCheck} />
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="ui-card p-4"><p className="text-xs font-semibold uppercase tracking-wide text-muted">Total assignments</p><p className="mt-1 text-2xl font-bold text-ink">{rows.length}</p></div>
      <div className="ui-card p-4"><p className="text-xs font-semibold uppercase tracking-wide text-muted">Open work</p><p className="mt-1 text-2xl font-bold text-ink">{openCount}</p></div>
      <div className="ui-card p-4"><p className="text-xs font-semibold uppercase tracking-wide text-muted">Awaiting review</p><p className="mt-1 text-2xl font-bold text-ink">{reviewCount}</p></div>
    </div>
    <MyAssignmentsTable rows={rows} />
  </main>;
}
