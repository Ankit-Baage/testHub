import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft, Blocks, CalendarDays, ClipboardCheck, FolderKanban, GitBranch, Layers3, PlayCircle, UsersRound } from "lucide-react";
import { ActionForm } from "../../../../../../components/ui/ActionForm";
import { ConnectivityFallback } from "../../../../../../components/ui/ConnectivityFallback";
import { PageHeader } from "../../../../../../components/ui/PageHeader";
import { StatusBadge } from "../../../../../../components/ui/StatusBadge";
import { isAdmin, isTechLead, roles } from "../../../../../../config/auth";
import { requireUser } from "../../../../../../lib/auth/session";
import { getProjectById, listModulesForUser } from "../../../../../../lib/data/projects";
import { listModuleAssignmentsForProject, listModuleAssignmentsForUser } from "../../../../../../lib/data/assignments";
import { listAssignableTeamMembers } from "../../../../../../lib/data/team";
import { listModuleChangeHistory } from "../../../../../../lib/data/activity";
import { listPublishedTestingReportsForUser, listTestingAssignmentsForUser } from "../../../../../../lib/data/testing-assignments";
import { listRunsForUser } from "../../../../../../lib/data/runs";
import { listRepoRunsForProject } from "../../../../../../lib/data/repo-runs";
import { formatStatus, moduleAssignmentPhaseLabels, modulePhaseLabels, testingTypeLabels } from "../../../../../../lib/data/types";
import { ModuleEditModal } from "../../../../../../modules/lead/projects/ModuleEditModal";
import { ModuleRepositoryRunsTable, ModuleTestRunsTable, ModuleWorkAssignmentsTable } from "../../../../../../modules/lead/projects/ModuleDetailTables";
import { TestingAssignmentsPanel } from "../../../../../../features/testing-assignments/TestingAssignmentsPanel";
import { CloneTestingRepositoryButton } from "../../../../../../features/testing-assignments/CloneTestingRepositoryButton";
import { TestingAssignmentActions } from "../../../../../../features/testing-assignments/TestingAssignmentActions";
import { DevqShareCommandButton } from "../../../../../../features/devq/DevqShareCommandButton";
import { startRepoRunAction } from "../../../../../../features/repo-runs/actions";

export const metadata = { title: "Module details — DevCrew" };

type Props = { params: Promise<{ id: string; moduleId: string }> };

function ChangeHistory({ rows }: { rows: Awaited<ReturnType<typeof listModuleChangeHistory>> }) {
  return <section className="ui-card overflow-hidden">
    <header className="border-b border-line px-5 py-4">
      <h2 className="text-base font-bold text-ink">Module change history</h2>
      <p className="mt-1 text-sm text-muted">Changes and handoffs recorded for this module.</p>
    </header>
    {rows.length === 0 ? <p className="px-5 py-6 text-sm text-muted">No module changes have been recorded yet.</p> : <ol className="divide-y divide-line">
      {rows.map((entry) => {
        const action = entry.action.split(".").at(-1)?.replaceAll("_", " ") ?? "updated";
        const detail = String(entry.details.assigneeName ?? entry.details.testerName ?? entry.details.note ?? "");
        const phase = String(entry.details.phase ?? "");
        return <li key={entry.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0"><p className="text-sm font-semibold capitalize text-ink">{action}</p><p className="mt-1 text-sm text-muted">{[detail, phase ? moduleAssignmentPhaseLabels[phase as keyof typeof moduleAssignmentPhaseLabels] ?? modulePhaseLabels[phase] ?? formatStatus(phase) : ""].filter(Boolean).join(" · ") || "Module details updated"}</p></div>
          <div className="shrink-0 text-xs text-muted"><span className="font-medium text-ink">{entry.actorName}</span><span className="mx-2">·</span>{entry.createdAt.toISOString().slice(0, 16).replace("T", " ")}</div>
        </li>;
      })}
    </ol>}
  </section>;
}

function SummaryCard({ icon: Icon, label, value, note }: { icon: typeof Layers3; label: string; value: string | number; note: string }) {
  return <article className="rounded-2xl border border-line bg-surface p-4 shadow-sm sm:p-5">
    <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p><p className="mt-2 text-2xl font-bold tracking-tight text-ink">{value}</p></div><span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-soft text-brand"><Icon className="h-5 w-5" aria-hidden="true" /></span></div>
    <p className="mt-2 text-xs leading-5 text-muted">{note}</p>
  </article>;
}

async function ModuleDetailContent({ params }: Props) {
  const { id: rawProjectId, moduleId: rawModuleId } = await params;
  const projectId = Number(rawProjectId);
  const moduleId = Number(rawModuleId);
  if (!Number.isSafeInteger(projectId) || projectId < 1 || !Number.isSafeInteger(moduleId) || moduleId < 1) notFound();

  const user = await requireUser();
  const admin = isAdmin(user.role);
  const canAssign = isTechLead(user.role);
  const canRunRepositoryTests = admin || canAssign;
  const project = await getProjectById(user, projectId);
  if (!project) notFound();

  const modules = await listModulesForUser(user, projectId);
  const moduleRecord = modules.find((item) => item.id === moduleId);
  if (!moduleRecord) notFound();

  const [moduleAssignments, allTestingAssignments, publishedReports, allRuns, allRepoRuns, history, teamMembers] = await Promise.all([
    canAssign || admin
      ? listModuleAssignmentsForProject(projectId)
      : listModuleAssignmentsForUser(Number(user.id)).then((rows) => rows.filter((row) => row.projectId === projectId)),
    listTestingAssignmentsForUser(user, projectId),
    listPublishedTestingReportsForUser(user.id, projectId),
    listRunsForUser(user, projectId),
    listRepoRunsForProject(user, projectId, 100),
    listModuleChangeHistory(projectId, [moduleRecord.id]),
    canAssign ? listAssignableTeamMembers(user) : Promise.resolve([]),
  ]);
  const workAssignments = moduleAssignments.filter((assignment) => assignment.moduleId === moduleRecord.id);
  const testingAssignments = allTestingAssignments.filter((assignment) => assignment.scope === "MODULE" && assignment.moduleId === moduleRecord.id);
  const myTestingAssignment = testingAssignments.find((assignment) => assignment.testerId === user.id);
  const modulePublishedReports = publishedReports.filter((report) => report.scope === "MODULE" && report.moduleId === moduleRecord.id);
  const latestSubmissionIds = new Set(testingAssignments.flatMap((assignment) => assignment.latestSubmission ? [assignment.latestSubmission.id] : []));
  const earlierPublishedReports = modulePublishedReports.filter((report) => !latestSubmissionIds.has(report.id));
  const testRuns = allRuns.filter((run) => run.moduleId === moduleRecord.id);
  const repositoryRuns = allRepoRuns.filter((run) => run.moduleId === moduleRecord.id);
  const activeWorkAssignments = workAssignments.filter((assignment) => assignment.isActive);
  const assignees = [...new Set(activeWorkAssignments.map((assignment) => assignment.assigneeName))];
  const assignableMembers = [
    ...teamMembers.map((member) => ({ id: member.id, name: member.name, designation: member.designation, role: member.role })),
    ...(canAssign ? [{ id: user.id, name: user.name ?? "Tech Lead", designation: "Tech Lead", role: roles.techLead }] : []),
  ];
  return <main className="space-y-6">
    <PageHeader
      title={moduleRecord.name}
      description={<><Link href="/projects" className="ui-link">Projects</Link><span className="mx-1.5 text-muted">/</span><Link href={`/projects/${project.id}`} className="ui-link">{project.name}</Link><span className="mx-1.5 text-muted">/</span><span className="font-mono">{moduleRecord.code}</span></>}
      icon={Blocks}
      actions={<Link href={`/projects/${project.id}`} className="ui-btn-secondary min-h-10 px-4 text-sm no-underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Project details</Link>}
    />

    <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-brand-navy-deep via-brand-navy to-brand-night p-5 text-white shadow-xl shadow-brand-navy-deep/10 sm:p-7">
      <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-brand/25 blur-3xl" />
      <div className="relative flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/60">Module overview</p><StatusBadge value={moduleRecord.isActive ? "ACTIVE" : "INACTIVE"} label={moduleRecord.isActive ? "Active" : "Inactive"} /></div>
          <h2 className="mt-3 break-words text-2xl font-bold tracking-tight sm:text-3xl">{moduleRecord.name}</h2>
          <p className="mt-1 font-mono text-sm text-white/70">{moduleRecord.code}</p>
          <p className="mt-4 max-w-3xl whitespace-pre-wrap text-sm leading-6 text-white/75">{moduleRecord.description?.trim() || "No module description has been added."}</p>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-white/70">
            <span className="inline-flex items-center gap-1.5"><FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />{project.name} <span className="font-mono">({project.code})</span></span>
            <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />Created {moduleRecord.createdAt.toISOString().slice(0, 10)}</span>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <span className="rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm font-semibold text-white">{modulePhaseLabels[moduleRecord.phase] ?? formatStatus(moduleRecord.phase)}</span>
          {canAssign && moduleRecord.isActive && <ModuleEditModal module={{ id: moduleRecord.id, projectId: project.id, name: moduleRecord.name, code: moduleRecord.code, description: moduleRecord.description, phase: moduleRecord.phase }} members={assignableMembers} assignedMemberId={activeWorkAssignments[0]?.assigneeId} />}
          {canRunRepositoryTests && project.sourceLocation && moduleRecord.isActive && <ActionForm action={startRepoRunAction} submitLabel="Run module test" pendingLabel="Starting..." size="sm"><input type="hidden" name="projectId" value={project.id} /><input type="hidden" name="moduleId" value={moduleRecord.id} /><input type="hidden" name="sourceType" value={project.sourceType ?? "GIT"} />{project.sourceType === "LOCAL" ? <input type="hidden" name="localPath" value={project.sourceLocation} /> : <><input type="hidden" name="repoUrl" value={project.sourceLocation} /><input type="hidden" name="branch" value="qa/tests" /><input type="hidden" name="defaultBranch" value="main" /></>}</ActionForm>}
        </div>
      </div>
    </section>

    {myTestingAssignment && <section className="ui-card overflow-hidden border-brand/20">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line bg-brand-soft/30 px-5 py-4 sm:px-6">
        <div>
          <div className="flex flex-wrap items-center gap-2"><p className="text-xs font-semibold uppercase tracking-wide text-brand">Your testing assignment</p><span className="rounded-full border border-brand/15 bg-surface px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted">{myTestingAssignment.githubCiConfigured ? "GitHub Actions" : "DevQ local"}</span></div>
          <h2 className="mt-1 text-lg font-bold text-ink">Test this module</h2>
          <p className="mt-1 text-sm text-muted">Clone the repository and run the assigned checks from this page. Your local or CI result will appear in the report history below.</p>
        </div>
        <StatusBadge value={myTestingAssignment.status} label={formatStatus(myTestingAssignment.status)} />
      </header>
      <div className="grid gap-5 px-5 py-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div className="min-w-0">
          <div className="flex flex-wrap gap-2">
            {myTestingAssignment.testTypes.map((type) => <span key={type} className="rounded-full border border-brand/15 bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand">{testingTypeLabels[type]}</span>)}
          </div>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-ink">{myTestingAssignment.instructions || "Run and report the tests for this module."}</p>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted">
            <span>Assigned by <strong className="font-semibold text-ink">{myTestingAssignment.assignedByName}</strong></span>
            <span>Due <strong className="font-semibold text-ink">{myTestingAssignment.dueDate ?? "Not set"}</strong></span>
            <span>Branch <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-ink">{myTestingAssignment.branchName}</code></span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4 lg:border-0 lg:pt-0">
          {myTestingAssignment.sourceType === "GIT" && myTestingAssignment.sourceLocation && <CloneTestingRepositoryButton repoUrl={myTestingAssignment.sourceLocation} branchName={myTestingAssignment.branchName} githubCiConfigured={myTestingAssignment.githubCiConfigured} />}
          {!myTestingAssignment.githubCiConfigured && <DevqShareCommandButton projectCode={myTestingAssignment.projectCode} moduleCode={myTestingAssignment.scope === "MODULE" ? myTestingAssignment.moduleCode : null} compact />}
          <TestingAssignmentActions assignment={myTestingAssignment} canReview={false} isWorker showLocalRun={myTestingAssignment.githubCiConfigured} />
        </div>
      </div>
    </section>}

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <SummaryCard icon={ClipboardCheck} label="Testing assignments" value={testingAssignments.length} note="Module-specific testing work, reports, and reviews." />
      <SummaryCard icon={PlayCircle} label="Local and CI runs" value={testRuns.length} note="Recorded test executions linked to this module." />
      <SummaryCard icon={GitBranch} label="Repository runs" value={repositoryRuns.length} note="Repository validation runs for this module." />
      <SummaryCard icon={UsersRound} label="Assigned members" value={assignees.length} note={assignees.length ? assignees.join(", ") : "No active design or engineering assignments."} />
    </section>

    <section className="ui-card overflow-hidden">
      <header className="border-b border-line px-5 py-4"><h2 className="text-base font-bold text-ink">Module work assignments</h2><p className="mt-1 text-sm text-muted">Design, frontend, and backend ownership and progress for this module.</p></header>
      <ModuleWorkAssignmentsTable rows={workAssignments} />
    </section>

    <TestingAssignmentsPanel
      assignments={testingAssignments}
      canReview={canAssign}
      isTester={user.role === roles.tester}
      currentUserId={user.id}
      title="Module testing and reports"
      showOpenWorkLink={false}
      showActions={false}
      showRepositoryControls={false}
    />

    {earlierPublishedReports.length > 0 && <section className="ui-card overflow-hidden">
      <header className="border-b border-line px-5 py-4"><h2 className="text-base font-bold text-ink">Earlier published reports</h2><p className="mt-1 text-sm text-muted">Previous reports explicitly shared with the organization.</p></header>
      <div className="divide-y divide-line">{earlierPublishedReports.map((report) => <article key={report.id} className="px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-semibold text-ink">{report.testerName}</p><p className="mt-1 text-xs text-muted">{report.testTypes.map(formatStatus).join(" · ")} · {report.createdAt.toISOString().slice(0, 10)}</p></div><StatusBadge value="PUBLISHED" /></div>
        <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-ink">{report.summary}</p>
        {report.findings && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted">{report.findings}</p>}
        {report.reportUrl && <a href={report.reportUrl} target="_blank" rel="noreferrer noopener" className="ui-link mt-3 inline-flex text-sm">Open report <GitBranch className="ml-1 h-4 w-4" aria-hidden="true" /></a>}
      </article>)}</div>
    </section>}

    <section className="ui-card overflow-hidden">
      <header className="border-b border-line px-5 py-4"><h2 className="text-base font-bold text-ink">Local and CI execution history</h2><p className="mt-1 text-sm text-muted">Every local or GitHub Actions result recorded against this module.</p></header>
      <ModuleTestRunsTable rows={testRuns} />
    </section>

    <section className="ui-card overflow-hidden">
      <header className="border-b border-line px-5 py-4"><h2 className="text-base font-bold text-ink">Repository run history</h2><p className="mt-1 text-sm text-muted">Automated repository checks started from TestHub.</p></header>
      <ModuleRepositoryRunsTable rows={repositoryRuns} />
    </section>

    <ChangeHistory rows={history} />
  </main>;
}

export default function ModuleDetailPage({ params }: Props) {
  return <Suspense fallback={<ConnectivityFallback variant="page" cards={4} />}><ModuleDetailContent params={params} /></Suspense>;
}
