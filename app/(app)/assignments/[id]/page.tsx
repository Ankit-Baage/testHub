import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { CalendarDays, ClipboardList, ExternalLink, FolderKanban, GitBranch, UserRound } from "lucide-react";
import { ConnectivityFallback } from "../../../../components/ui/ConnectivityFallback";
import { PageHeader } from "../../../../components/ui/PageHeader";
import { StatusBadge } from "../../../../components/ui/StatusBadge";
import { isAdmin, isTechLead } from "../../../../config/auth";
import { requireUser } from "../../../../lib/auth/session";
import { getAssignmentReferenceById, getModuleAssignmentById, getModuleDepartmentAssignmentById, getProjectAssignmentById } from "../../../../lib/data/assignments";
import { getProjectById } from "../../../../lib/data/projects";
import { assignmentExecutionModeLabels, formatStatus } from "../../../../lib/data/types";
import { CloneTestingRepositoryButton } from "../../../../features/testing-assignments/CloneTestingRepositoryButton";
import { DevqShareCommandButton } from "../../../../features/devq/DevqShareCommandButton";
import { LeadAssignmentCard } from "../../../../features/testing-assignments/TestingAssignmentsPanel";
import { listTestingAssignmentsForUser } from "../../../../lib/data/testing-assignments";
import { TesterAssignmentBanner } from "../../../../modules/tester/assignments/TesterAssignmentBanner";
import { roles } from "../../../../config/auth";

export const metadata = { title: "Assignment Details — DevCrew" };

function InfoCard({ icon: Icon, label, children }: { icon: typeof ClipboardList; label: string; children: React.ReactNode }) {
  return <article className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
    <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted"><Icon className="h-4 w-4 text-brand" aria-hidden="true" />{label}</p>
    <div className="mt-2 text-sm font-semibold leading-6 text-ink">{children}</div>
  </article>;
}

async function AssignmentDetails({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ type?: string }> }) {
  const user = await requireUser();
  const { id: rawId } = await params;
  const { type: legacyType } = await searchParams;
  const publicId = Number(rawId);
  if (!Number.isSafeInteger(publicId) || publicId < 1) notFound();
  const reference = legacyType ? null : await getAssignmentReferenceById(publicId);
  const id = reference?.sourceId ?? publicId;
  const type = reference?.sourceKind.toLowerCase() ?? legacyType;
  if ((!reference && !legacyType) || (type && !["module", "project", "testing", "department"].includes(type))) notFound();

  if (type === "testing") {
    const testingAssignments = await listTestingAssignmentsForUser(user);
    const testingAssignment = testingAssignments.find((item) => item.id === id);
    if (testingAssignment) {
      if (user.role === roles.tester) return <main className="space-y-5">
        <PageHeader title={`Assignment #${testingAssignment.publicId}`} description={<Link href="/assignments" className="ui-link">Assignments</Link>} icon={ClipboardList} />
        <TesterAssignmentBanner assignment={{
          projectName: testingAssignment.projectName,
          projectCode: testingAssignment.projectCode,
          moduleName: testingAssignment.scope === "MODULE" ? testingAssignment.moduleName : null,
          moduleCode: testingAssignment.scope === "MODULE" ? testingAssignment.moduleCode : null,
          sourceType: testingAssignment.sourceType,
          sourceLocation: testingAssignment.sourceLocation,
          assignedByName: testingAssignment.assignedByName,
          executionMode: testingAssignment.executionMode,
          createdAt: testingAssignment.createdAt,
          dueDate: testingAssignment.dueDate,
          branchName: testingAssignment.branchName,
          status: testingAssignment.status,
        }} />
        <LeadAssignmentCard assignment={testingAssignment} currentUserId={user.id} genericHeading showHero={false} showAssignmentId={false} />
      </main>;
      return <main className="space-y-6">
        <PageHeader title={`Assignment #${testingAssignment.publicId}`} description={<Link href="/assignments" className="ui-link">Assignments</Link>} icon={ClipboardList} actions={<StatusBadge value={testingAssignment.status} label={formatStatus(testingAssignment.status)} />} />
        <LeadAssignmentCard assignment={testingAssignment} currentUserId={user.id} genericHeading />
      </main>;
    }
    notFound();
  }

  if (type === "department") {
    const assignment = await getModuleDepartmentAssignmentById(id);
    if (!assignment || (!isAdmin(user.role) && !isTechLead(user.role) && assignment.assigneeId !== user.id) || !await getProjectById(user, assignment.projectId)) notFound();
    const workName = assignment.note.trim() || `${formatStatus(assignment.department)} work`;
    return <main className="space-y-6">
      <PageHeader title={`Assignment #${assignment.publicId}`} description={<><Link href="/assignments" className="ui-link">Assignments</Link><span className="mx-1.5 text-muted">/</span><span>#{assignment.publicId}</span></>} icon={ClipboardList} actions={<StatusBadge value={assignment.status} label={formatStatus(assignment.status)} />} />
      <section className="ui-card p-5 sm:p-6"><p className="text-xs font-semibold uppercase tracking-wide text-muted">{formatStatus(assignment.department)} assignment</p><h2 className="mt-2 text-xl font-bold text-ink">{workName}</h2><p className="mt-1 font-mono text-sm text-muted">{assignment.moduleCode}</p></section>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <InfoCard icon={FolderKanban} label="Project"><Link href={`/projects/${assignment.projectId}`} className="text-brand no-underline hover:underline">{assignment.projectName} ({assignment.projectCode})</Link></InfoCard>
        <InfoCard icon={ClipboardList} label="Module">{assignment.moduleName} ({assignment.moduleCode})</InfoCard>
        <InfoCard icon={UserRound} label="Assigned by">{assignment.assignedByName}</InfoCard>
        <InfoCard icon={GitBranch} label="Run method">Not specified</InfoCard>
        <InfoCard icon={CalendarDays} label="Assigned date">{assignment.createdAt.toISOString().slice(0, 10)}</InfoCard>
        <InfoCard icon={CalendarDays} label="Due date">{assignment.dueDate ?? "Not set"}</InfoCard>
      </section>
      <section className="ui-card p-5 sm:p-6"><h2 className="text-base font-bold text-ink">Project repository</h2>{assignment.projectSourceLocation ? <a href={assignment.projectSourceLocation} target="_blank" rel="noreferrer noopener" className="ui-link mt-3 inline-flex min-h-10 max-w-full items-center gap-2 break-all text-sm">{assignment.projectSourceLocation}<ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" /></a> : <p className="mt-3 text-sm text-muted">No repository link is configured for this project.</p>}</section>
      <section className="ui-card p-5 sm:p-6"><h2 className="text-base font-bold text-ink">Assignment details</h2><p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-ink">{assignment.note || "No additional task notes were provided."}</p></section>
    </main>;
  }

  const [moduleCandidate, projectCandidate] = await Promise.all([
    type === "project" ? Promise.resolve(null) : getModuleAssignmentById(id),
    type === "module" ? Promise.resolve(null) : getProjectAssignmentById(id),
  ]);
  const canViewForLead = isAdmin(user.role) || isTechLead(user.role);
  const moduleAssignment = moduleCandidate?.isActive && (canViewForLead || Number(moduleCandidate.assigneeId) === Number(user.id)) && await getProjectById(user, moduleCandidate.projectId) ? moduleCandidate : null;
  const projectAssignment = projectCandidate?.isActive && (canViewForLead || Number(projectCandidate.assigneeId) === Number(user.id)) && await getProjectById(user, projectCandidate.projectId) ? projectCandidate : null;
  const assignment = moduleAssignment ?? projectAssignment;
  if (!assignment) notFound();

  const workName = moduleAssignment?.moduleName ?? "Whole project";
  const workCode = moduleAssignment?.moduleCode ?? null;
  const detailHref = `/projects/${assignment.projectId}${moduleAssignment ? "#modules" : ""}`;
  const subjectLabel = moduleAssignment ? "Module" : "Scope";

  if (user.role === roles.tester) return <main className="space-y-5">
    <PageHeader
      title={`Assignment #${assignment.publicId}`}
      description={<Link href="/assignments" className="ui-link">Assignments</Link>}
      icon={ClipboardList}
    />
    <TesterAssignmentBanner assignment={{
      projectName: assignment.projectName,
      projectCode: assignment.projectCode,
      moduleName: moduleAssignment?.moduleName ?? null,
      moduleCode: moduleAssignment?.moduleCode ?? null,
      sourceType: assignment.projectSourceType,
      sourceLocation: assignment.projectSourceLocation,
      assignedByName: assignment.assignedByName,
      executionMode: assignment.executionMode,
      createdAt: assignment.createdAt,
      dueDate: assignment.dueDate,
      branchName: assignment.branchName,
      status: assignment.status,
    }} />
    <section className="ui-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><h2 className="text-base font-bold text-ink">Work on this assignment</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-muted">Clone the project, run the tests from your editor or terminal, then share the result with your lead.</p></div>
        <div className="flex flex-wrap items-center gap-2">
          {assignment.projectSourceType === "GIT" && assignment.projectSourceLocation
            ? <CloneTestingRepositoryButton repoUrl={assignment.projectSourceLocation} branchName={assignment.branchName} githubCiConfigured={assignment.executionMode === "CI"} />
            : <span className="rounded-xl border border-line bg-surface-2 px-3 py-2 text-xs text-muted">No Git repository is configured for this project.</span>}
          {assignment.executionMode === "LOCAL" && <DevqShareCommandButton projectCode={assignment.projectCode} moduleCode={moduleAssignment?.moduleCode} assignmentId={assignment.id} assignmentKind={moduleAssignment ? "MODULE" : "PROJECT"} />}
        </div>
      </div>
      <div className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
        <div className="rounded-xl bg-surface-2/60 p-3"><p className="text-xs font-semibold text-ink">1. Clone the repository</p><p className="mt-1 text-xs leading-5 text-muted">Open the clone instructions and copy the command for Git Bash or your terminal.</p></div>
        <div className="rounded-xl bg-surface-2/60 p-3"><p className="text-xs font-semibold text-ink">2. Run and share your test</p><p className="mt-1 text-xs leading-5 text-muted">Run the test locally. For local assignments, use the DevQ share command to send the report to this assignment.</p></div>
      </div>
    </section>
    <section className="ui-card p-5 sm:p-6"><h2 className="text-base font-bold text-ink">Assignment instructions</h2><p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-ink">{assignment.note || "No additional instructions were provided."}</p></section>
  </main>;

  return <main className="space-y-6">
    <PageHeader
      title={`Assignment #${assignment.publicId}`}
      description={<><Link href="/assignments" className="ui-link">Assignments</Link><span className="mx-1.5 text-muted">/</span><span>#{assignment.publicId}</span></>}
      icon={ClipboardList}
      actions={<StatusBadge value={assignment.status} label={formatStatus(assignment.status)} />}
    />

    <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-brand-navy-deep via-brand-navy to-brand-night p-5 text-white shadow-xl sm:p-7">
      <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-brand/25 blur-3xl" />
      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/60">Assigned work</p><h2 className="mt-2 text-2xl font-bold">{workName}</h2><p className="mt-2 font-mono text-sm text-white/70">{workCode ?? assignment.projectCode}</p></div>
        <StatusBadge value={assignment.status} label={formatStatus(assignment.status)} />
      </div>
    </section>

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <InfoCard icon={FolderKanban} label="Project"><Link href={`/projects/${assignment.projectId}`} className="text-brand no-underline hover:underline">{assignment.projectName} <span className="font-mono text-xs">({assignment.projectCode})</span></Link></InfoCard>
      <InfoCard icon={ClipboardList} label={subjectLabel}><Link href={detailHref} className="text-brand no-underline hover:underline">{workName}{workCode && <span className="ml-1 font-mono text-xs">({workCode})</span>}</Link></InfoCard>
      <InfoCard icon={GitBranch} label="Department">{formatStatus(assignment.phase)}</InfoCard>
      <InfoCard icon={GitBranch} label="Repository">{assignment.projectSourceLocation ? <a href={assignment.projectSourceLocation} target="_blank" rel="noreferrer noopener" className="ui-link inline-flex items-start gap-2 break-all">{assignment.projectSourceLocation}<ExternalLink className="mt-1 h-3.5 w-3.5 shrink-0" aria-hidden="true" /></a> : "No repository link configured"}</InfoCard>
      <InfoCard icon={UserRound} label="Assigned by">{assignment.assignedByName}</InfoCard>
      <InfoCard icon={GitBranch} label="Run method">{assignmentExecutionModeLabels[assignment.executionMode]}{assignment.executionMode === "CI" && <span className="mt-1 block break-all text-xs font-normal text-muted">{assignment.branchName || "CI branch setup pending"}</span>}</InfoCard>
      <InfoCard icon={CalendarDays} label="Assigned date">{assignment.createdAt.toISOString().slice(0, 10)}</InfoCard>
      <InfoCard icon={CalendarDays} label="Due date">{assignment.dueDate ?? "Not set"}</InfoCard>
    </section>

    <section className="ui-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><h2 className="text-base font-bold text-ink">Work on this assignment</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-muted">Clone the project, run the tests from your editor or terminal, then share the result with your lead.</p></div>
        <div className="flex flex-wrap items-center gap-2">
          {assignment.projectSourceType === "GIT" && assignment.projectSourceLocation
            ? <CloneTestingRepositoryButton repoUrl={assignment.projectSourceLocation} branchName={assignment.branchName} githubCiConfigured={assignment.executionMode === "CI"} />
            : <span className="rounded-xl border border-line bg-surface-2 px-3 py-2 text-xs text-muted">No Git repository is configured for this project.</span>}
          {assignment.executionMode === "LOCAL" && <DevqShareCommandButton projectCode={assignment.projectCode} moduleCode={moduleAssignment?.moduleCode} assignmentId={assignment.id} assignmentKind={moduleAssignment ? "MODULE" : "PROJECT"} />}
        </div>
      </div>
      <div className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
        <div className="rounded-xl bg-surface-2/60 p-3"><p className="text-xs font-semibold text-ink">1. Clone the repository</p><p className="mt-1 text-xs leading-5 text-muted">Open the clone instructions and copy the command for Git Bash or your terminal.</p></div>
        <div className="rounded-xl bg-surface-2/60 p-3"><p className="text-xs font-semibold text-ink">2. Run and share your test</p><p className="mt-1 text-xs leading-5 text-muted">Run the test locally. For local assignments, use the DevQ share command to send the report to this assignment.</p></div>
      </div>
    </section>

    <section className="ui-card p-5 sm:p-6"><h2 className="text-base font-bold text-ink">Assignment instructions</h2><p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-ink">{assignment.note || "No additional instructions were provided."}</p></section>
  </main>;
}

export default function AssignmentDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ type?: string }> }) {
  return <Suspense fallback={<ConnectivityFallback variant="page" cards={4} />}><AssignmentDetails params={params} searchParams={searchParams} /></Suspense>;
}
