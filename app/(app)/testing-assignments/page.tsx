import { Suspense } from "react";
import { ClipboardCheck } from "lucide-react";
import { ConnectivityFallback } from "../../../components/ui/ConnectivityFallback";
import { PageHeader } from "../../../components/ui/PageHeader";
import { isAdmin, isTechLead, roles } from "../../../config/auth";
import { requireUser } from "../../../lib/auth/session";
import { listTestingAssignmentsForUser } from "../../../lib/data/testing-assignments";
import { TestingAssignmentsPanel } from "../../../features/testing-assignments/TestingAssignmentsPanel";
import { listProjectsForUser, listModulesForUser } from "../../../lib/data/projects";
import { listAssignableTeamMembers } from "../../../lib/data/team";
import { TestingAssignmentCreateModal } from "../../../features/testing-assignments/TestingAssignmentCreateModal";

export const metadata = { title: "Testing Assignments — DevCrew" };

async function TestingAssignmentsContent() {
  const user = await requireUser();
  const [assignments, projects, teamMembers] = await Promise.all([
    listTestingAssignmentsForUser(user),
    isLeadRole(user.role) ? listProjectsForUser(user) : Promise.resolve([]),
    isLeadRole(user.role) ? listAssignableTeamMembers(user) : Promise.resolve([]),
  ]);
  const isLead = isTechLead(user.role);
  const isTester = user.role === roles.tester;
  const pendingReview = assignments.filter((assignment) => assignment.status === "UNDER_REVIEW").length;
  const activeWork = assignments.filter((assignment) => ["ASSIGNED", "IN_PROGRESS", "CHANGES_REQUESTED"].includes(assignment.status)).length;
  const modules = isLead ? (await Promise.all(projects.map((project) => listModulesForUser(user, project.id)))).flat() : [];
  const testers = isLead ? [
    ...teamMembers.filter((member) => member.role === roles.tester && member.isActive).map((member) => ({ id: member.id, name: member.name, designation: member.designation })),
    { id: user.id, name: user.name ?? "Tech Lead", designation: "Tech Lead", isSelf: true },
  ] : [];

  return <main className="space-y-6">
    <PageHeader title={isLead ? "Team Testing Assignments" : isAdmin(user.role) ? "Testing Assignments" : "My Testing Assignments"} description={isLead ? "Assign focused test work and review the reports submitted by your team." : isAdmin(user.role) ? "Read-only view of testing assignments and reports across the organization." : "Your assigned testing work, reports, and review feedback."} icon={ClipboardCheck} />
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="ui-card p-4"><p className="text-xs font-semibold uppercase tracking-wide text-muted">Total assignments</p><p className="mt-1 text-2xl font-bold text-ink">{assignments.length}</p></div>
      <div className="ui-card p-4"><p className="text-xs font-semibold uppercase tracking-wide text-muted">Active work</p><p className="mt-1 text-2xl font-bold text-ink">{activeWork}</p></div>
      <div className="ui-card p-4"><p className="text-xs font-semibold uppercase tracking-wide text-muted">Awaiting review</p><p className="mt-1 text-2xl font-bold text-ink">{pendingReview}</p></div>
    </div>
    <TestingAssignmentsPanel assignments={assignments} canReview={isLead} isTester={isTester} currentUserId={user.id} title={isLead ? "Assignments from your team" : "Assigned testing work"} showOpenWorkLink={false} createControl={isLead ? <TestingAssignmentCreateModal projects={projects.map((project) => ({ id: project.id, name: project.name, code: project.code }))} modules={modules.map((module) => ({ id: module.id, projectId: module.projectId, name: module.name, code: module.code }))} testers={testers} /> : undefined} />
  </main>;
}

function isLeadRole(role: string) { return isTechLead(role); }

export default function TestingAssignmentsPage() {
  return <Suspense fallback={<ConnectivityFallback variant="table" rows={5} cols={5} />}><TestingAssignmentsContent /></Suspense>;
}
