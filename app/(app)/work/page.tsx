import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, ClipboardCheck, ClipboardList } from "lucide-react";
import { PageHeader } from "../../../components/ui/PageHeader";
import { ConnectivityFallback } from "../../../components/ui/ConnectivityFallback";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { RecordTable } from "../../../components/ui/RecordTable";
import { requireUser } from "../../../lib/auth/session";
import { listOrganizationWorkItems } from "../../../lib/data/assignments";
import { isAdmin, isTechLead, roles } from "../../../config/auth";
import { LeadDashboard } from "../../../modules/tech-lead/dashboard/LeadDashboard";
import { listTestingAssignmentsForUser } from "../../../lib/data/testing-assignments";
import { TestingAssignmentsPanel } from "../../../features/testing-assignments/TestingAssignmentsPanel";
import type { TestingAssignmentRow } from "../../../lib/data/testing-assignments";
import { assignmentExecutionModeLabels, formatStatus } from "../../../lib/data/types";
import { assignmentDetailHref } from "../../../lib/data/assignment-route";

function LeadTestingAssignmentsSummary({ assignments }: { assignments: TestingAssignmentRow[] }) {
  const latest = assignments.reduce<TestingAssignmentRow | null>((current, assignment) => {
    if (!current) return assignment;
    return assignment.createdAt.getTime() > current.createdAt.getTime() ? assignment : current;
  }, null);

  return <section className="ui-card overflow-hidden">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-soft text-brand"><ClipboardCheck className="h-5 w-5" aria-hidden="true" /></span>
        <div><h2 className="text-base font-bold text-ink">Team testing assignments</h2><p className="mt-0.5 text-sm text-muted">A quick look at the team&apos;s testing queue.</p></div>
      </div>
      <Link href="/testing-assignments" className="ui-btn-secondary min-h-10 px-4 text-sm no-underline">View testing assignments <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
    </header>
    <div className="grid gap-4 p-4 sm:p-5 md:grid-cols-[180px_minmax(0,1fr)]">
      <div className="flex flex-col justify-center rounded-2xl border border-brand/15 bg-brand-soft/35 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Total team assignments</p>
        <p className="mt-1 text-3xl font-bold tracking-tight text-ink">{assignments.length}</p>
        <p className="mt-1 text-xs text-muted">Active testing requests</p>
      </div>
      {latest ? <div className="min-w-0 rounded-2xl border border-line p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Most recent assignment</p>
            <p className="mt-1.5 truncate text-sm font-bold text-ink">{latest.projectName} <span className="font-mono text-xs font-semibold text-brand">{latest.projectCode}</span></p>
            <p className="mt-1 truncate text-sm text-muted">{latest.scope === "MODULE" ? <>{latest.moduleName} <span className="font-mono text-xs">{latest.moduleCode}</span></> : "Whole project"}</p>
          </div>
          <StatusBadge value={latest.status} label={formatStatus(latest.status)} />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line pt-3 text-xs text-muted">
          <span><span className="font-semibold text-ink">Due date:</span> {latest.dueDate ?? "Not set"}</span>
          <span><span className="font-semibold text-ink">Assigned tester:</span> {latest.testerName}</span>
        </div>
      </div> : <div className="flex min-h-28 items-center rounded-2xl border border-dashed border-line px-4 text-sm text-muted">No testing assignments have been created for your team yet.</div>}
    </div>
  </section>;
}

export const metadata = { title: "Team Work — DevCrew" };

async function TeamWorkContent() {
  const user = await requireUser();
  const [items, testingAssignments] = await Promise.all([
    listOrganizationWorkItems({ id: user.id, role: user.role }),
    listTestingAssignmentsForUser(user),
  ]);
  const lead = isTechLead(user.role);
  const tester = user.role === roles.tester;
  const admin = isAdmin(user.role);

  return (
    <main className="space-y-6">
      {lead && <LeadDashboard user={user} />}
      {!lead && <PageHeader title={tester ? "My Team Work" : admin ? "Organization Work" : "Team Work"} description={tester ? "Your assigned modules, testing work, and reports." : "Active module assignments and their latest test results, shared with your organization."} icon={ClipboardList} />}
      {lead && <div><h2 className="text-base font-bold text-ink">Team assignments</h2><p className="mt-1 text-sm text-muted">Latest status and test activity for your team&apos;s module and testing work.</p></div>}

      {(items.length > 0 || !tester) && <section className="ui-card overflow-hidden">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div><h2 className="text-base font-bold text-ink">{tester ? "My module assignments" : "Module assignments"}</h2><p className="mt-1 text-sm text-muted">Assigned development modules and their latest CI results.</p></div>
          <Link href="/projects" className="ui-link inline-flex items-center gap-1 text-sm">Projects <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        </header>
        {items.length === 0 ? <p className="p-5 text-sm text-muted">There are no active module assignments in {lead ? "your team" : "the organization"}.</p> : <>
          <RecordTable
            bare
            caption={tester ? "My module assignments" : "Team module assignments"}
            searchPlaceholder="Search modules, projects, assignees, or status..."
            rows={items.map((item) => ({
              id: item.id,
              assignmentRef: String(item.publicId),
              projectId: item.projectId,
              executionMode: assignmentExecutionModeLabels[item.executionMode],
              assignmentBranch: item.assignmentBranch,
              module: `${item.moduleName} (${item.moduleCode})`,
              project: item.projectName,
              due: item.dueDate ? `Due ${item.dueDate}` : "",
              assignee: tester ? item.assignedByName : item.assigneeName,
              assignmentBy: tester ? "" : `Assigned by ${item.assignedByName}`,
              status: item.status,
              runId: item.latestRunId ?? "",
              hasRun: item.latestRunId !== null,
              run: item.latestRunId ? `Run #${item.latestRunId}` : "No linked run yet",
              runStatus: item.latestRunStatus ?? "",
              runDetails: [item.latestGateStatus ? `Gate: ${item.latestGateStatus}` : "", item.latestSuiteStatus ? `Module tests: ${item.latestSuiteStatus}` : "", item.latestTestsTotal !== null ? `${item.latestTestsPassed} passed · ${item.latestTestsFailed} failed · ${item.latestTestsSkipped} skipped / ${item.latestTestsTotal}` : "", item.latestBranch ? `${item.latestBranch}${item.latestCommitSha ? ` · ${item.latestCommitSha.slice(0, 8)}` : ""}` : ""].filter(Boolean).join(" · "),
              pullRequestUrl: item.latestPullRequestUrl,
              reportUrl: item.latestReportUrl,
            }))}
            columns={[
              { key: "module", header: "Module / project", kind: "link", href: "/assignments/{assignmentRef}", subKey: "project" },
              { key: "executionMode", header: "Run method", subKey: "assignmentBranch" },
              { key: "due", header: "Due", kind: "muted" },
              { key: "assignee", header: tester ? "Assigned by" : "Assignee", subKey: "assignmentBy" },
              { key: "status", header: "Assignment", kind: "status" },
              { key: "run", header: "Latest test run", kind: "link", href: "/runs/{runId}", hrefKey: "hasRun", subKey: "runStatus" },
              { key: "runDetails", header: "Run details", kind: "muted" },
              { key: "pullRequestUrl", header: "Pull request", kind: "external-link", href: "{pullRequestUrl}", hrefKey: "pullRequestUrl" },
              { key: "reportUrl", header: "CI report", kind: "external-link", href: "{reportUrl}", hrefKey: "reportUrl" },
            ]}
          />
          <div className="grid gap-3 p-3 md:hidden">{items.map((item) => <article key={item.id} className="rounded-2xl border border-line bg-surface p-4">
            <div className="flex items-start justify-between gap-3"><div className="min-w-0"><Link href={assignmentDetailHref(item.publicId)} className="block truncate text-sm font-semibold text-ink no-underline hover:text-brand">{item.moduleName} <span className="font-mono text-xs text-muted">({item.moduleCode})</span></Link><p className="mt-1 truncate text-xs text-muted">{item.projectName}</p></div><StatusBadge value={item.status} /></div>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-xs"><div><dt className="font-semibold uppercase tracking-wide text-muted">{tester ? "Assigned by" : "Assignee"}</dt><dd className="mt-1 text-sm text-ink">{tester ? item.assignedByName : item.assigneeName}</dd></div><div><dt className="font-semibold uppercase tracking-wide text-muted">Due</dt><dd className="mt-1 text-sm text-ink">{item.dueDate ?? "—"}</dd></div></dl>
            <div className="mt-3 border-t border-line pt-3 text-xs"><p className="font-medium text-ink">Run method: {assignmentExecutionModeLabels[item.executionMode]}</p>{item.assignmentBranch && <p className="mt-1 font-mono text-muted">{item.assignmentBranch}</p>}{item.latestRunId ? <Link href={`/runs/${item.latestRunId}`} className="ui-link mt-2 inline-block">Run #{item.latestRunId} · {item.latestRunStatus ?? "Unknown"}</Link> : <p className="mt-2 text-muted">No linked run yet</p>}{item.latestReportUrl && <a className="ui-link ml-3" href={item.latestReportUrl} target="_blank" rel="noreferrer">CI report ↗</a>}</div>
          </article>)}</div>
        </>}
      </section>}

      {lead ? <LeadTestingAssignmentsSummary assignments={testingAssignments} /> : testingAssignments.length > 0 && <TestingAssignmentsPanel assignments={testingAssignments} canReview={false} isTester={tester} currentUserId={user.id} title={admin ? "Organization testing assignments" : "My assignments"} showOpenWorkLink={false} />}
      {tester && items.length === 0 && testingAssignments.length === 0 && <section className="ui-card p-5 text-sm text-muted">You don&apos;t have active assignments yet.</section>}
    </main>
  );
}

export default function TeamWorkPage() {
  return <Suspense fallback={<ConnectivityFallback variant="table" rows={5} cols={5} />}><TeamWorkContent /></Suspense>;
}
