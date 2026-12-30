import Link from "next/link";
import { ArrowUpRight, CalendarDays, ClipboardCheck, GitBranch, RadioTower, UserRound } from "lucide-react";
import { ActionForm } from "../../components/ui/ActionForm";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { TextAreaField } from "../../components/ui/TextAreaField";
import { formatStatus, testingTypeLabels } from "../../lib/data/types";
import type { TestingAssignmentRow } from "../../lib/data/testing-assignments";
import { publishTestingReportAction, reviewTestingAssignmentAction, startTestingAssignmentAction } from "./actions";
import { TestingReportModal } from "./TestingReportModal";
import { CloneTestingRepositoryButton } from "./CloneTestingRepositoryButton";

function ReviewControls({ assignment }: { assignment: TestingAssignmentRow }) {
  return <div className="grid gap-2 sm:grid-cols-2">
    <ActionForm action={reviewTestingAssignmentAction} submitLabel="Approve" size="sm" className="flex flex-col gap-2">
      <input type="hidden" name="assignmentId" value={assignment.id} /><input type="hidden" name="decision" value="APPROVED" />
      <TextAreaField id={`review-approve-${assignment.id}`} name="note" label="Review note (optional)" maxLength={4000} rows={2} />
    </ActionForm>
    <ActionForm action={reviewTestingAssignmentAction} submitLabel="Request changes" variant="secondary" size="sm" className="flex flex-col gap-2">
      <input type="hidden" name="assignmentId" value={assignment.id} /><input type="hidden" name="decision" value="CHANGES_REQUESTED" />
      <TextAreaField id={`review-changes-${assignment.id}`} name="note" label="Changes needed" required maxLength={4000} rows={2} />
    </ActionForm>
  </div>;
}

function AssignmentActions({ assignment, canReview, isWorker }: { assignment: TestingAssignmentRow; canReview: boolean; isWorker: boolean }) {
  if (canReview && assignment.status === "UNDER_REVIEW") return <ReviewControls assignment={assignment} />;
  if (isWorker && ["ASSIGNED", "CHANGES_REQUESTED"].includes(assignment.status)) return <div className="flex flex-wrap gap-2"><ActionForm action={startTestingAssignmentAction} submitLabel="Start work" pendingLabel="Starting…" size="sm"><input type="hidden" name="assignmentId" value={assignment.id} /></ActionForm><TestingReportModal assignmentId={assignment.id} branchName={assignment.branchName} /></div>;
  if (isWorker && assignment.status === "IN_PROGRESS") return <TestingReportModal assignmentId={assignment.id} branchName={assignment.branchName} />;
  if (canReview && assignment.status === "APPROVED" && assignment.latestSubmission) return <ActionForm action={publishTestingReportAction} submitLabel={assignment.latestSubmission.isPublished ? "Unpublish report" : "Publish report"} variant="secondary" size="sm"><input type="hidden" name="assignmentId" value={assignment.id} /><input type="hidden" name="submissionId" value={assignment.latestSubmission.id} /><input type="hidden" name="published" value={assignment.latestSubmission.isPublished ? "false" : "true"} /></ActionForm>;
  return <span className="text-xs text-muted">{canReview && assignment.status === "APPROVED" ? "Approved" : "Waiting for update"}</span>;
}

function AssignmentDetails({ assignment }: { assignment: TestingAssignmentRow }) {
  return <>
    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted">Testing assignment #{assignment.id}</p>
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
      <RadioTower className="h-3.5 w-3.5 text-brand" aria-hidden="true" /><Link href={`/runs/${assignment.latestRun.id}`} className="font-semibold text-ink underline">GitHub Actions run #{assignment.latestRun.id}</Link><StatusBadge value={assignment.latestRun.status} />
      {assignment.latestRun.testsTotal !== null && <span className="text-muted">{assignment.latestRun.testsPassed} passed · {assignment.latestRun.testsFailed} failed · {assignment.latestRun.testsSkipped} skipped / {assignment.latestRun.testsTotal}</span>}
      {assignment.latestRun.reportUrl && <a href={assignment.latestRun.reportUrl} target="_blank" rel="noreferrer noopener" className="ui-link inline-flex items-center gap-1">CI report <ArrowUpRight className="h-3 w-3" aria-hidden="true" /></a>}
      {assignment.latestRun.commitSha && <span className="font-mono text-muted">{assignment.latestRun.commitSha.slice(0, 8)}</span>}
    </div>}
    {assignment.latestReview?.note && <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950"><span className="font-semibold">Lead feedback:</span> {assignment.latestReview.note}</p>}
  </>;
}

function LeadAssignmentCard({ assignment, currentUserId }: { assignment: TestingAssignmentRow; currentUserId: string }) {
  const isModule = assignment.scope === "MODULE";
  const run = assignment.latestRun;
  const submission = assignment.latestSubmission;
  const isWorker = assignment.testerId === currentUserId;

  return <article className="rounded-2xl border border-line bg-surface p-4 shadow-sm sm:p-5 lg:p-6">
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
      <section className="rounded-xl border border-line bg-surface-2/60 p-3.5 sm:p-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Project</p>
        <h3 className="mt-1.5 text-base font-bold leading-snug text-ink">{assignment.projectName}</h3>
        <p className="mt-1 font-mono text-xs font-semibold tracking-wide text-brand">{assignment.projectCode}</p>
      </section>
      <section className="rounded-xl border border-line bg-surface-2/60 p-3.5 sm:p-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Testing scope</p>
        <h3 className="mt-1.5 text-base font-bold leading-snug text-ink">{isModule ? assignment.moduleName : "Whole project"}</h3>
        <p className="mt-1 font-mono text-xs font-semibold tracking-wide text-brand">{isModule ? assignment.moduleCode : "Project-level testing"}</p>
        {isModule && <p className="mt-2 text-xs text-muted">Module in <span className="font-medium text-ink">{assignment.projectName} ({assignment.projectCode})</span></p>}
      </section>
      <div className="flex items-center justify-between gap-3 rounded-xl border border-line px-3.5 py-3 sm:min-w-36 sm:flex-col sm:items-start sm:justify-center sm:px-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Assignment status</p>
        <StatusBadge value={assignment.status} label={formatStatus(assignment.status)} />
      </div>
    </div>

    <div className="mt-4 grid gap-3 border-b border-line pb-4 sm:grid-cols-2 xl:grid-cols-3">
      <div className="flex min-w-0 items-start gap-3 rounded-xl bg-surface-2/50 p-3.5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><UserRound className="h-4 w-4" aria-hidden="true" /></span>
        <div className="min-w-0"><p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Assigned tester</p><p className="mt-1 truncate text-sm font-semibold text-ink">{assignment.testerName}</p><p className="truncate text-xs text-muted">{assignment.testerEmail}</p></div>
      </div>
      <div className="flex min-w-0 items-start gap-3 rounded-xl bg-surface-2/50 p-3.5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><CalendarDays className="h-4 w-4" aria-hidden="true" /></span>
        <div><p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Due date</p><p className="mt-1 text-sm font-semibold text-ink">{assignment.dueDate ?? "No due date"}</p><p className="text-xs text-muted">Assigned by {assignment.assignedByName}</p></div>
      </div>
      <div className="min-w-0 rounded-xl bg-surface-2/50 p-3.5 sm:col-span-2 xl:col-span-1">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Test types</p>
        <div className="mt-2 flex flex-wrap gap-1.5">{assignment.testTypes.map((type) => <span key={type} className="rounded-full border border-brand/15 bg-brand-soft px-2.5 py-1 text-[11px] font-semibold text-brand">{testingTypeLabels[type]}</span>)}</div>
      </div>
    </div>

    {assignment.instructions && <div className="mt-4 rounded-xl border border-line px-3.5 py-3 sm:px-4">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Lead instructions</p>
      <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-ink">{assignment.instructions}</p>
    </div>}

    <div className="mt-4 grid gap-3 xl:grid-cols-2">
      <section className="min-w-0 rounded-xl border border-line p-3.5 sm:p-4">
        <div className="flex items-center gap-2"><ClipboardCheck className="h-4 w-4 text-brand" aria-hidden="true" /><h4 className="text-sm font-bold text-ink">Tester report</h4></div>
        {submission ? <>
          <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed text-ink">{submission.summary}</p>
          {submission.findings && <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-muted">{submission.findings}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
            <span>Submitted {submission.createdAt.toISOString().slice(0, 10)}</span>
            <span className={submission.isPublished ? "font-semibold text-success" : "text-muted"}>{submission.isPublished ? "Published to organization" : "Team-only"}</span>
            {submission.reportUrl && <a href={submission.reportUrl} target="_blank" rel="noreferrer noopener" className="ui-link inline-flex items-center gap-1">Open linked report <ArrowUpRight className="h-3 w-3" aria-hidden="true" /></a>}
          </div>
        </> : <p className="mt-2.5 text-sm text-muted">No tester report submitted yet.</p>}
      </section>

      <section className="min-w-0 rounded-xl border border-line p-3.5 sm:p-4">
        <div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2"><RadioTower className="h-4 w-4 text-brand" aria-hidden="true" /><h4 className="text-sm font-bold text-ink">CI result</h4></div>{run && <StatusBadge value={run.status} label={formatStatus(run.status)} />}</div>
        {run ? <>
          <p className="mt-2.5 text-sm text-ink">{run.testsTotal === null ? "Automated gate result recorded." : `${run.testsPassed} passed · ${run.testsFailed} failed · ${run.testsSkipped} skipped of ${run.testsTotal} tests.`}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
            <Link href={`/runs/${run.id}`} className="ui-link font-semibold">View run #{run.id}</Link>
            {run.branch && <span>Branch <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-ink">{run.branch}</code></span>}
            {run.commitSha && <span>Commit <code className="font-mono text-ink">{run.commitSha.slice(0, 8)}</code></span>}
            {run.reportUrl && <a href={run.reportUrl} target="_blank" rel="noreferrer noopener" className="ui-link inline-flex items-center gap-1">Open GitHub Actions <ArrowUpRight className="h-3 w-3" aria-hidden="true" /></a>}
          </div>
        </> : <p className="mt-2.5 text-sm text-muted">No CI result received yet.</p>}
      </section>
    </div>

    <div className="mt-4 flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
        <span>Assignment <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-ink">#{assignment.id}</code></span>
        <span>Branch <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-ink">{assignment.branchName}</code></span>
        {assignment.sourceType === "GIT" && assignment.sourceLocation && <><a href={assignment.sourceLocation} target="_blank" rel="noreferrer noopener" className="ui-link inline-flex items-center gap-1"><GitBranch className="h-3 w-3" aria-hidden="true" />Open repository</a><CloneTestingRepositoryButton repoUrl={assignment.sourceLocation} branchName={assignment.branchName} /></>}
      </div>
      <AssignmentActions assignment={assignment} canReview isWorker={isWorker} />
    </div>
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
}: {
  assignments: TestingAssignmentRow[];
  canReview: boolean;
  isTester: boolean;
  currentUserId: string;
  createControl?: React.ReactNode;
  title?: string;
  showOpenWorkLink?: boolean;
}) {
  return <section className="ui-card overflow-hidden">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
      <div><h2 className="text-base font-bold text-ink">{title}</h2><p className="mt-1 text-sm text-muted">Testing requests, tester reports, CI results, and lead decisions.</p></div>
      <div className="flex items-center gap-3">{showOpenWorkLink && <Link href="/testing-assignments" className="ui-link text-sm">Open testing work</Link>}{createControl}</div>
    </header>
    {assignments.length === 0 ? <p className="p-5 text-sm text-muted">No testing assignments yet.</p> : canReview ? <div className="space-y-4 p-3 sm:p-4 lg:p-5">{assignments.map((assignment) => <LeadAssignmentCard key={assignment.id} assignment={assignment} currentUserId={currentUserId} />)}</div> : <>
      <div className="hidden overflow-x-auto lg:block"><table className="ui-table"><thead className="text-muted"><tr><th className="py-3 pl-4 pr-3 text-left">Scope / request</th><th className="py-3 pr-3 text-left">Tester</th><th className="py-3 pr-3 text-left">Status</th><th className="py-3 pr-4 text-left">Report and CI</th><th className="py-3 pr-4 text-left">Action</th></tr></thead>
        <tbody>{assignments.map((assignment) => <tr key={assignment.id} className="border-t align-top"><td className="py-3 pl-4 pr-3"><p className="text-sm font-semibold text-ink">{assignment.projectName} · {assignment.scope === "PROJECT" ? "Whole project" : `${assignment.moduleName} (${assignment.moduleCode})`}</p><div className="mt-2"><AssignmentDetails assignment={assignment} /></div></td><td className="py-3 pr-3 text-sm text-ink">{assignment.testerName}<div className="text-xs text-muted">{assignment.testerEmail}</div></td><td className="py-3 pr-3"><StatusBadge value={assignment.status} label={formatStatus(assignment.status)} /><p className="mt-1 text-[11px] text-muted">Assigned by {assignment.assignedByName}</p></td><td className="max-w-sm py-3 pr-4 text-sm">{assignment.latestSubmission ? <span className="text-emerald-700">Report submitted</span> : <span className="text-muted">No report yet</span>}{assignment.sourceType === "GIT" && assignment.sourceLocation && <div className="mt-2 flex flex-wrap items-center gap-2"><a href={assignment.sourceLocation} target="_blank" rel="noreferrer noopener" className="ui-link inline-flex items-center gap-1 text-xs"><GitBranch className="h-3 w-3" aria-hidden="true" /> Open repository</a><CloneTestingRepositoryButton repoUrl={assignment.sourceLocation} branchName={assignment.branchName} /></div>}</td><td className="min-w-52 py-3 pr-4"><AssignmentActions assignment={assignment} canReview={canReview} isWorker={isTester || assignment.testerId === currentUserId} /></td></tr>)}</tbody>
      </table></div>
      <div className="grid gap-3 p-3 lg:hidden">{assignments.map((assignment) => <article key={assignment.id} className="rounded-2xl border border-line bg-surface p-4">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-sm font-semibold text-ink">{assignment.projectName} · {assignment.scope === "PROJECT" ? "Whole project" : `${assignment.moduleName} (${assignment.moduleCode})`}</h3><p className="mt-1 text-xs text-muted">Assigned to {assignment.testerName}</p></div><StatusBadge value={assignment.status} label={formatStatus(assignment.status)} /></div>
        <div className="mt-3"><AssignmentDetails assignment={assignment} /></div>
        {assignment.sourceType === "GIT" && assignment.sourceLocation && <div className="mt-3 flex flex-wrap items-center gap-3"><a href={assignment.sourceLocation} target="_blank" rel="noreferrer noopener" className="ui-link inline-flex items-center gap-1 text-xs"><GitBranch className="h-3 w-3" aria-hidden="true" /> Open repository</a><CloneTestingRepositoryButton repoUrl={assignment.sourceLocation} branchName={assignment.branchName} /></div>}
        <div className="mt-4 border-t border-line pt-3"><AssignmentActions assignment={assignment} canReview={canReview} isWorker={isTester || assignment.testerId === currentUserId} /></div>
      </article>)}</div>
    </>}
  </section>;
}
