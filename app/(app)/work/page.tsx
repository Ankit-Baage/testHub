import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, ClipboardList } from "lucide-react";
import { PageHeader } from "../../../components/ui/PageHeader";
import { ConnectivityFallback } from "../../../components/ui/ConnectivityFallback";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { requireUser } from "../../../lib/auth/session";
import { listOrganizationWorkItems } from "../../../lib/data/assignments";
import { isAdmin, isTechLead, roles } from "../../../config/auth";
import { LeadDashboard } from "../../../modules/lead/dashboard/LeadDashboard";
import { listTestingAssignmentsForUser } from "../../../lib/data/testing-assignments";
import { TestingAssignmentsPanel } from "../../../features/testing-assignments/TestingAssignmentsPanel";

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
          <div className="hidden overflow-x-auto md:block"><table className="ui-table">
            <thead className="bg-soft text-left text-muted"><tr><th className="px-4 py-3">Module / project</th><th className="px-4 py-3">{tester ? "Assigned by" : "Assignee"}</th><th className="px-4 py-3">Assignment</th><th className="px-4 py-3">Latest test run</th><th className="px-4 py-3">Report</th></tr></thead>
            <tbody>{items.map((item) => <tr key={item.id} className="border-t align-top">
              <td className="px-4 py-3"><Link href={`/projects/${item.projectId}`} className="font-semibold text-ink no-underline hover:text-brand">{item.moduleName} <span className="font-mono text-xs text-muted">({item.moduleCode})</span></Link><div className="text-xs text-muted">{item.projectName}</div>{item.dueDate && <div className="mt-1 text-xs text-muted">Due {item.dueDate}</div>}</td>
              <td className="px-4 py-3 text-sm">{tester ? item.assignedByName : item.assigneeName}{!tester && <div className="text-xs text-muted">Assigned by {item.assignedByName}</div>}</td>
              <td className="px-4 py-3"><StatusBadge value={item.status} /></td>
              <td className="px-4 py-3 text-sm">{item.latestRunId ? <><Link href={`/runs/${item.latestRunId}`} className="font-medium underline">Run #{item.latestRunId}</Link><div className="mt-1"><StatusBadge value={item.latestRunStatus ?? "UNKNOWN"} /></div>{(item.latestGateStatus || item.latestSuiteStatus) && <div className="mt-1 text-xs text-muted">Gate: {item.latestGateStatus || "—"} · Module tests: {item.latestSuiteStatus || "—"}</div>}{item.latestTestsTotal !== null && <div className="mt-1 text-xs text-muted">{item.latestTestsPassed} passed · {item.latestTestsFailed} failed · {item.latestTestsSkipped} skipped / {item.latestTestsTotal}</div>}{item.latestBranch && <div className="mt-1 max-w-48 truncate font-mono text-xs text-muted">{item.latestBranch} {item.latestCommitSha ? `· ${item.latestCommitSha.slice(0, 8)}` : ""}</div>}</> : <span className="text-sm text-muted">No linked run yet</span>}</td>
              <td className="px-4 py-3 text-sm">{item.latestPullRequestUrl && <a className="ui-link block" href={item.latestPullRequestUrl} target="_blank" rel="noreferrer">Pull request ↗</a>}{item.latestReportUrl && <a className="ui-link block" href={item.latestReportUrl} target="_blank" rel="noreferrer">CI report ↗</a>}{!item.latestPullRequestUrl && !item.latestReportUrl && <span className="text-muted">—</span>}</td>
            </tr>)}</tbody>
          </table></div>
          <div className="grid gap-3 p-3 md:hidden">{items.map((item) => <article key={item.id} className="rounded-2xl border border-line bg-surface p-4">
            <div className="flex items-start justify-between gap-3"><div className="min-w-0"><Link href={`/projects/${item.projectId}`} className="block truncate text-sm font-semibold text-ink no-underline hover:text-brand">{item.moduleName} <span className="font-mono text-xs text-muted">({item.moduleCode})</span></Link><p className="mt-1 truncate text-xs text-muted">{item.projectName}</p></div><StatusBadge value={item.status} /></div>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-xs"><div><dt className="font-semibold uppercase tracking-wide text-muted">{tester ? "Assigned by" : "Assignee"}</dt><dd className="mt-1 text-sm text-ink">{tester ? item.assignedByName : item.assigneeName}</dd></div><div><dt className="font-semibold uppercase tracking-wide text-muted">Due</dt><dd className="mt-1 text-sm text-ink">{item.dueDate ?? "—"}</dd></div></dl>
            <div className="mt-3 border-t border-line pt-3 text-xs">{item.latestRunId ? <Link href={`/runs/${item.latestRunId}`} className="ui-link">Run #{item.latestRunId} · {item.latestRunStatus ?? "Unknown"}</Link> : <span className="text-muted">No linked run yet</span>}{item.latestReportUrl && <a className="ui-link ml-3" href={item.latestReportUrl} target="_blank" rel="noreferrer">CI report ↗</a>}</div>
          </article>)}</div>
        </>}
      </section>}

      {testingAssignments.length > 0 && <TestingAssignmentsPanel assignments={testingAssignments} canReview={lead} isTester={tester} currentUserId={user.id} title={lead ? "Team testing assignments" : admin ? "Organization testing assignments" : "My testing assignments"} showOpenWorkLink={false} />}
      {tester && items.length === 0 && testingAssignments.length === 0 && <section className="ui-card p-5 text-sm text-muted">You don&apos;t have active module or testing assignments yet.</section>}
    </main>
  );
}

export default function TeamWorkPage() {
  return <Suspense fallback={<ConnectivityFallback variant="table" rows={5} cols={5} />}><TeamWorkContent /></Suspense>;
}
