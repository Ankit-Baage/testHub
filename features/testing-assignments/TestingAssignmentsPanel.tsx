import Link from "next/link";
import { ArrowUpRight, CalendarDays, CheckCircle2, ClipboardCheck, FileText, GitBranch, RadioTower, UserRound } from "lucide-react";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { assignmentExecutionModeLabels, formatStatus, testingTypeLabels } from "../../lib/data/types";
import type { TestingAssignmentRow } from "../../lib/data/testing-assignments";
import { CloneTestingRepositoryButton } from "./CloneTestingRepositoryButton";
import { LeadTestingAssignmentsTable } from "./LeadTestingAssignmentsTable";
import { TestingAssignmentActions } from "./TestingAssignmentActions";
import { TestingAssignmentsListTable } from "./TestingAssignmentsListTable";
import { DevqShareCommandButton } from "../devq/DevqShareCommandButton";

function AssignmentDetails({ assignment }: { assignment: TestingAssignmentRow }) {
  return <>
    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted">Assignment #{assignment.publicId}</p>
    <div className="flex flex-wrap gap-1.5">{assignment.testTypes.map((type) => <span key={type} className="rounded-full border border-brand/15 bg-brand-soft px-2 py-1 text-[11px] font-semibold text-brand">{testingTypeLabels[type]}</span>)}</div>
    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted">{assignment.instructions}</p>
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
      <span>Branch <code className="rounded bg-surface-2 px-1.5 py-0.5 text-ink">{assignment.branchName}</code></span>
      {assignment.dueDate && <span>Due {assignment.dueDate}</span>}
      {assignment.scope === "MODULE" && assignment.moduleName && <span>Module: {assignment.moduleName} ({assignment.moduleCode})</span>}
      <span>CI callback ID: <code className="rounded bg-surface-2 px-1.5 py-0.5 text-ink">testingAssignmentId: {assignment.id}</code></span>
    </div>
    {assignment.latestSubmission && <div className="mt-3 rounded-xl border border-line bg-surface-2/60 p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">Latest tester report</p>
      <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{assignment.latestSubmission.summary}</p>
      <p className="mt-1 text-[11px] text-muted">Submitted {assignment.latestSubmission.createdAt.toISOString().slice(0, 10)}{assignment.latestSubmission.isPublished ? " · Published to organization" : " · Team-only"}</p>
      {assignment.latestSubmission.findings && <p className="mt-2 whitespace-pre-wrap text-xs text-muted">{assignment.latestSubmission.findings}</p>}
      {assignment.latestSubmission.reportUrl && <a href={assignment.latestSubmission.reportUrl} target="_blank" rel="noreferrer noopener" className="ui-link mt-2 inline-flex items-center gap-1 text-xs">Open report / PR <ArrowUpRight className="h-3 w-3" aria-hidden="true" /></a>}
      {assignment.latestSubmission.commitSha && <p className="mt-1 font-mono text-[11px] text-muted">Commit {assignment.latestSubmission.commitSha}</p>}
    </div>}
    {assignment.latestRun && <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-line px-3 py-2 text-xs">
      <RadioTower className="h-3.5 w-3.5 text-brand" aria-hidden="true" /><Link href={`/runs/${assignment.latestRun.id}`} className="font-semibold text-ink underline">{assignment.latestRun.externalSource === "testhub-local" ? "Local run" : "GitHub Actions run"} #{assignment.latestRun.id}</Link><StatusBadge value={assignment.latestRun.status} />
      {assignment.latestRun.testsTotal !== null && <span className="text-muted">{assignment.latestRun.testsPassed} passed · {assignment.latestRun.testsFailed} failed · {assignment.latestRun.testsSkipped} skipped / {assignment.latestRun.testsTotal}</span>}
      {assignment.latestRun.reportUrl && <a href={assignment.latestRun.reportUrl} target="_blank" rel="noreferrer noopener" className="ui-link inline-flex items-center gap-1">CI report <ArrowUpRight className="h-3 w-3" aria-hidden="true" /></a>}
      {assignment.latestRun.commitSha && <span className="font-mono text-muted">{assignment.latestRun.commitSha.slice(0, 8)}</span>}
    </div>}
    {assignment.latestReview?.note && <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950"><span className="font-semibold">Lead feedback:</span> {assignment.latestReview.note}</p>}
  </>;
}

export function LeadAssignmentCard({ assignment, currentUserId, genericHeading = false, showHero = true, showAssignmentId = true }: { assignment: TestingAssignmentRow; currentUserId: string; genericHeading?: boolean; showHero?: boolean; showAssignmentId?: boolean }) {
  const isModule = assignment.scope === "MODULE";
  const run = assignment.latestRun;
  const submission = assignment.latestSubmission;
  const isWorker = assignment.testerId === currentUserId;

  return <article className="space-y-5">
    {showHero && <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-brand-navy-deep via-brand-navy to-brand-night p-5 text-white shadow-xl shadow-brand-navy-deep/10 sm:p-7">
      <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-brand/25 blur-3xl" />
      <div className="relative flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0 flex-1 py-1">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h2 className="break-words text-2xl font-bold tracking-tight text-white sm:text-3xl">{assignment.projectName}</h2>
              <StatusBadge value={assignment.status} label={formatStatus(assignment.status)} />
            </div>
            <p className="mt-1 font-mono text-sm font-semibold tracking-wide text-white/65">{assignment.projectCode}</p>
            <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-white/85">
              <span className="font-semibold">{isModule ? assignment.moduleName : "Whole project"}</span>
              <span className="rounded-md border border-white/15 bg-white/10 px-2 py-1 font-mono text-xs">{isModule ? assignment.moduleCode : "PROJECT SCOPE"}</span>
            </div>
          </div>
        </div>
        <div className="grid shrink-0 gap-3 sm:grid-cols-3 xl:min-w-[540px]">
          <div className="rounded-2xl border border-white/10 bg-white/[0.07] p-4">
            <div className="flex items-center gap-2 text-white/60"><UserRound className="h-4 w-4" aria-hidden="true" /><p className="text-[11px] font-semibold uppercase tracking-wide">Assigned tester</p></div>
            <p className="mt-2 truncate text-sm font-semibold text-white">{assignment.testerName}</p>
            <p className="mt-0.5 truncate text-xs text-white/65">{assignment.testerEmail}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.07] p-4">
            <div className="flex items-center gap-2 text-white/60"><CalendarDays className="h-4 w-4" aria-hidden="true" /><p className="text-[11px] font-semibold uppercase tracking-wide">Due date</p></div>
            <p className="mt-2 text-sm font-semibold text-white">{assignment.dueDate ?? "Not set"}</p>
            <p className="mt-0.5 text-xs text-white/65">Assigned by {assignment.assignedByName}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.07] p-4">
            <div className="flex items-center gap-2 text-white/60"><GitBranch className="h-4 w-4" aria-hidden="true" /><p className="text-[11px] font-semibold uppercase tracking-wide">Run method</p></div>
            <p className="mt-2 text-sm font-semibold text-white">{assignmentExecutionModeLabels[assignment.executionMode]}</p>
          </div>
        </div>
      </div>
      <div className="relative mt-6 grid gap-4 border-t border-white/10 pt-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/55">Assignment branch</p>
            <code className="mt-1.5 block break-all text-xs font-medium text-white/90">{assignment.branchName || "Not configured"}</code>
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/55">Project source</p>
            {assignment.sourceLocation ? assignment.sourceType === "GIT" ? <a href={assignment.sourceLocation} target="_blank" rel="noreferrer noopener" className="mt-1.5 block break-all text-xs font-medium text-white/90 underline decoration-white/35 underline-offset-2 hover:text-white">{assignment.sourceLocation}</a> : <p className="mt-1.5 break-all text-xs font-medium text-white/90">{assignment.sourceLocation}</p> : <p className="mt-1.5 text-xs text-white/65">No project source configured</p>}
          </div>
        </div>
        {assignment.sourceType === "GIT" && assignment.sourceLocation && <div className="flex flex-wrap gap-2">
          <a href={assignment.sourceLocation} target="_blank" rel="noreferrer noopener" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 text-xs font-semibold text-white no-underline transition hover:bg-white/15"><GitBranch className="h-4 w-4" aria-hidden="true" /> Open repository <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /></a>
          <CloneTestingRepositoryButton repoUrl={assignment.sourceLocation} branchName={assignment.branchName} />
        </div>}
      </div>
    </section>}

    <section className="ui-card p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><ClipboardCheck className="h-5 w-5" aria-hidden="true" /></span>
        <div className="min-w-0"><h3 className="text-base font-bold text-ink">{genericHeading ? "Assignment plan" : "Testing plan"}</h3><p className="mt-1 text-sm text-muted">Requested checks and instructions for this assignment.</p></div>
      </div>
      <div className="mt-5 border-t border-line pt-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Test types</p>
        {assignment.testTypes.length ? <div className="mt-3 flex flex-wrap gap-2">{assignment.testTypes.map((type) => <span key={type} className="rounded-full border border-brand/15 bg-brand-soft px-3 py-1.5 text-xs font-semibold text-brand">{testingTypeLabels[type]}</span>)}</div> : <p className="mt-2 text-sm text-muted">No test types specified.</p>}
        <div className="mt-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Lead instructions</p>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-ink">{assignment.instructions || "No additional instructions were provided."}</p>
        </div>
        <div className={`mt-5 grid gap-3 border-t border-line pt-5 ${showAssignmentId ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
          {showAssignmentId && <div className="rounded-2xl border border-line bg-surface-2/50 px-4 py-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Assignment ID</p>
            <p className="mt-1.5 font-mono text-base font-bold text-ink">#{assignment.publicId}</p>
          </div>}
          <div className="rounded-2xl border border-line bg-surface-2/50 px-4 py-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Created</p>
            <p className="mt-1.5 text-base font-semibold text-ink">{assignment.createdAt.toISOString().slice(0, 10)}</p>
          </div>
          <div className="rounded-2xl border border-line bg-surface-2/50 px-4 py-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Last updated</p>
            <p className="mt-1.5 text-base font-semibold text-ink">{assignment.updatedAt.toISOString().slice(0, 10)}</p>
          </div>
        </div>
      </div>
    </section>

    <div className="grid gap-5 xl:grid-cols-2">
      <section className="flex min-w-0 flex-col rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-info-soft text-info"><FileText className="h-5 w-5" aria-hidden="true" /></span>
            <div><h3 className="text-base font-bold text-ink">Tester report</h3><p className="mt-1 text-sm text-muted">The latest findings submitted by the assigned tester.</p></div>
          </div>
          {submission && <span className={`rounded-full px-3 py-1 text-xs font-semibold ${submission.isPublished ? "bg-emerald-50 text-emerald-700" : "bg-surface-2 text-muted"}`}>{submission.isPublished ? "Published to organization" : "Team-only report"}</span>}
        </div>
        {submission ? <div className="mt-5 space-y-4 border-t border-line pt-5">
          <div><p className="text-xs font-semibold uppercase tracking-wide text-muted">Summary</p><p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-ink">{submission.summary || "No summary provided."}</p></div>
          {submission.findings && <div className="rounded-2xl border border-line bg-surface-2/60 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-muted">Findings and notes</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-ink">{submission.findings}</p></div>}
          <p className="text-xs text-muted">Submitted {submission.createdAt.toISOString().slice(0, 10)}{submission.commitSha ? <> · Commit <code className="rounded bg-surface-2 px-1.5 py-1 font-mono text-ink">{submission.commitSha}</code></> : null}</p>
        </div> : <div className="mt-5 rounded-2xl border border-dashed border-line bg-surface-2/40 px-4 py-6 text-sm text-muted">The tester has not submitted a report yet.</div>}
        <footer className="mt-auto pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Actions</p>
            {submission?.reportUrl ? <a href={submission.reportUrl} target="_blank" rel="noreferrer noopener" className="ui-btn-secondary min-h-10 px-3.5 text-xs no-underline">Open report / pull request <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></a> : <span className="text-xs text-muted">No linked report or pull request</span>}
          </div>
        </footer>
      </section>

      <section className="flex min-w-0 flex-col rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><RadioTower className="h-5 w-5" aria-hidden="true" /></span><div><h3 className="text-base font-bold text-ink">Latest test result</h3><p className="mt-1 text-sm text-muted">Local runs and GitHub Actions results for this assignment.</p></div></div>
          {run && <StatusBadge value={run.status} label={formatStatus(run.status)} />}
        </div>
        {run ? <div className="mt-5 space-y-4 border-t border-line pt-5">
          {run.testsTotal !== null ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[{ label: "Passed", value: run.testsPassed, tone: "text-emerald-700" }, { label: "Failed", value: run.testsFailed, tone: "text-rose-700" }, { label: "Skipped", value: run.testsSkipped, tone: "text-amber-700" }, { label: "Total", value: run.testsTotal, tone: "text-ink" }].map((item) => <div key={item.label} className="rounded-xl border border-line bg-surface-2/60 p-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted">{item.label}</p><p className={`mt-1 text-xl font-bold ${item.tone}`}>{item.value ?? "—"}</p></div>)}
          </div> : <p className="rounded-xl bg-surface-2/60 p-4 text-sm leading-6 text-muted">The CI run is recorded, but its report did not include parsed test counts.</p>}
          <dl className="space-y-3 text-xs">
            <div className="flex items-start justify-between gap-3"><dt className="text-muted">Run</dt><dd className="text-right text-ink">#{run.id} · {run.createdAt.toISOString().slice(0, 10)}</dd></div>
            {run.branch && <div className="flex items-start justify-between gap-3"><dt className="text-muted">Branch</dt><dd className="max-w-[75%] break-all text-right font-mono text-ink">{run.branch}</dd></div>}
            {run.commitSha && <div className="flex items-start justify-between gap-3"><dt className="text-muted">Commit</dt><dd className="max-w-[75%] break-all text-right font-mono text-ink">{run.commitSha}</dd></div>}
          </dl>
        </div> : <div className="mt-5 rounded-2xl border border-dashed border-line bg-surface-2/40 px-4 py-6 text-sm text-muted">No local or CI result has been recorded yet.</div>}
        <footer className="mt-auto pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Actions</p>
            {run ? <div className="flex flex-wrap gap-2">
              {run.reportUrl && <a href={run.reportUrl} target="_blank" rel="noreferrer noopener" className="ui-btn-secondary min-h-10 px-3.5 text-xs no-underline">GitHub Actions <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></a>}
              <Link href={`/runs/${run.id}`} className="ui-btn-secondary min-h-10 px-3.5 text-xs no-underline">View test run <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></Link>
            </div> : <span className="text-xs text-muted">Actions available when CI reports a run</span>}
          </div>
        </footer>
      </section>
    </div>

    <section className="ui-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700"><CheckCircle2 className="h-5 w-5" aria-hidden="true" /></span><div><h3 className="text-base font-bold text-ink">Lead review</h3><p className="mt-1 text-sm text-muted">Review the submission and record the next decision.</p></div></div>
        {assignment.latestReview && <div className="flex flex-wrap items-center gap-2"><StatusBadge value={assignment.latestReview.decision} label={formatStatus(assignment.latestReview.decision)} /><span className="text-xs text-muted">{assignment.latestReview.createdAt.toISOString().slice(0, 10)}</span></div>}
      </div>
      {assignment.latestReview?.note && <p className="mt-4 rounded-xl border border-line bg-surface-2/50 p-3.5 text-sm leading-6 text-ink">{assignment.latestReview.note}</p>}
      <div className="mt-4 border-t border-line pt-4"><TestingAssignmentActions assignment={assignment} canReview isWorker={isWorker} /></div>
    </section>

  </article>;
}

export function TestingAssignmentsPanel({
  assignments,
  canReview,
  isTester,
  currentUserId,
  createControl,
  title = "Testing Assignments",
  showOpenWorkLink = true,
  showActions = true,
  showRepositoryControls = true,
  summaryOnly = false,
}: {
  assignments: TestingAssignmentRow[];
  canReview: boolean;
  isTester: boolean;
  currentUserId: string;
  createControl?: React.ReactNode;
  title?: string;
  showOpenWorkLink?: boolean;
  showActions?: boolean;
  showRepositoryControls?: boolean;
  summaryOnly?: boolean;
}) {
  return <section className="ui-card overflow-hidden">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
      <div><h2 className="text-base font-bold text-ink">{title}</h2><p className="mt-1 text-sm text-muted">Testing requests, tester reports, CI results, and lead decisions.</p></div>
      <div className="flex items-center gap-3">{showOpenWorkLink && <Link href="/testing-assignments" className="ui-link text-sm">Open testing work</Link>}{createControl}</div>
    </header>
    {assignments.length === 0 ? <p className="p-5 text-sm text-muted">No testing assignments yet.</p> : canReview ? <LeadTestingAssignmentsTable assignments={assignments} /> : <>
      <div className="hidden lg:block"><TestingAssignmentsListTable assignments={assignments} canReview={canReview} isTester={isTester} currentUserId={currentUserId} showActions={showActions} showRepositoryControls={showRepositoryControls} summaryOnly={summaryOnly} /></div>
      <div className="grid gap-3 p-3 lg:hidden">{assignments.map((assignment) => <article key={assignment.id} className="rounded-2xl border border-line bg-surface p-4">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-sm font-semibold text-ink">{assignment.projectName}</h3><p className="mt-0.5 font-mono text-xs text-muted">{assignment.projectCode}</p><p className="mt-2 text-sm text-ink">{assignment.scope === "PROJECT" ? "Whole project" : assignment.moduleName}</p>{assignment.scope === "MODULE" && <p className="font-mono text-xs text-muted">{assignment.moduleCode}</p>}{!summaryOnly && <p className="mt-1 text-xs text-muted">Assigned to {assignment.testerName}</p>}</div><StatusBadge value={assignment.status} label={formatStatus(assignment.status)} /></div>
        {summaryOnly ? <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 text-xs"><div><p className="font-semibold text-muted">Latest run</p>{assignment.latestRun ? <><p className="mt-1 font-semibold text-ink">{assignment.latestRun.externalSource === "testhub-local" ? "Local" : "GitHub Actions"}</p><Link href={`/runs/${assignment.latestRun.id}`} className="ui-link mt-1 inline-block">Run #{assignment.latestRun.id}</Link></> : <p className="mt-1 text-muted">Not run yet</p>}</div><p className="text-muted">Due {assignment.dueDate ?? "Not set"}</p></div> : <div className="mt-3"><AssignmentDetails assignment={assignment} /></div>}
        {showRepositoryControls && assignment.sourceType === "GIT" && assignment.sourceLocation && <div className="mt-3 flex flex-wrap items-center gap-3"><a href={assignment.sourceLocation} target="_blank" rel="noreferrer noopener" className="ui-link inline-flex items-center gap-1 text-xs"><GitBranch className="h-3 w-3" aria-hidden="true" /> Open repository</a><CloneTestingRepositoryButton repoUrl={assignment.sourceLocation} branchName={assignment.branchName} githubCiConfigured={assignment.githubCiConfigured} /></div>}
        {showActions && <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">{!assignment.githubCiConfigured && (isTester || assignment.testerId === currentUserId) && <DevqShareCommandButton projectCode={assignment.projectCode} moduleCode={assignment.scope === "MODULE" ? assignment.moduleCode : null} compact />}<TestingAssignmentActions assignment={assignment} canReview={canReview} isWorker={isTester || assignment.testerId === currentUserId} showLocalRun={assignment.githubCiConfigured} /></div>}
      </article>)}</div>
    </>}
  </section>;
}
