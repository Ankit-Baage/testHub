import { Suspense } from "react";
import { ClipboardCheck } from "lucide-react";
import { ConnectivityFallback } from "../../../components/ui/ConnectivityFallback";
import { PageHeader } from "../../../components/ui/PageHeader";
import { isAdmin, isTechLead, roles } from "../../../config/auth";
import { requireUser } from "../../../lib/auth/session";
import { listTestingAssignmentsForUser } from "../../../lib/data/testing-assignments";
import { TestingAssignmentsPanel } from "../../../features/testing-assignments/TestingAssignmentsPanel";

export const metadata = { title: "Testing Assignments — DevCrew" };

async function TestingAssignmentsContent() {
  const user = await requireUser();
  const assignments = await listTestingAssignmentsForUser(user);
  const isLead = isTechLead(user.role);
  const isTester = user.role === roles.tester;
  const pendingReview = assignments.filter((assignment) => assignment.status === "UNDER_REVIEW").length;
  const activeWork = assignments.filter((assignment) => ["ASSIGNED", "IN_PROGRESS", "CHANGES_REQUESTED"].includes(assignment.status)).length;

  return <main className="space-y-6">
    <PageHeader title={isLead ? "Team Testing Assignments" : isAdmin(user.role) ? "Testing Assignments" : "My Testing Assignments"} description={isLead ? "Review your team’s assigned test work, status, and reports." : isAdmin(user.role) ? "Read-only view of testing assignments and reports across the organization." : "Your assigned testing work, reports, and review feedback."} icon={ClipboardCheck} />
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="ui-card p-4"><p className="text-xs font-semibold uppercase tracking-wide text-muted">Total assignments</p><p className="mt-1 text-2xl font-bold text-ink">{assignments.length}</p></div>
      <div className="ui-card p-4"><p className="text-xs font-semibold uppercase tracking-wide text-muted">Active work</p><p className="mt-1 text-2xl font-bold text-ink">{activeWork}</p></div>
      <div className="ui-card p-4"><p className="text-xs font-semibold uppercase tracking-wide text-muted">Awaiting review</p><p className="mt-1 text-2xl font-bold text-ink">{pendingReview}</p></div>
    </div>
    <TestingAssignmentsPanel assignments={assignments} canReview={isLead} isTester={isTester} currentUserId={user.id} title={isLead ? "Team testing assignments" : "Assigned testing work"} showOpenWorkLink={false} showActions={false} showRepositoryControls={false} summaryOnly />
  </main>;
}

export default function TestingAssignmentsPage() {
  return <Suspense fallback={<ConnectivityFallback variant="table" rows={5} cols={5} />}><TestingAssignmentsContent /></Suspense>;
}
