import Link from "next/link";
import { Suspense } from "react";
import { ClipboardList } from "lucide-react";
import { PageHeader } from "../../../components/ui/PageHeader";
import { ConnectivityFallback } from "../../../components/ui/ConnectivityFallback";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { requireUser } from "../../../lib/auth/session";
import { listOrganizationWorkItems } from "../../../lib/data/assignments";

export const metadata = { title: "Team Work — DevCrew" };

async function TeamWorkContent() {
  const user = await requireUser();
  const items = await listOrganizationWorkItems({ id: user.id, role: user.role });

  return (
    <main className="space-y-6">
      <PageHeader
        title="Team Work"
        description="Active module assignments and their latest test results, shared with your organization."
        icon={ClipboardList}
      />
      <section className="ui-card overflow-hidden">
        {items.length === 0 ? (
          <p className="p-5 text-sm text-muted">There are no active module assignments in your organization.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="ui-table">
              <thead className="bg-soft text-left text-muted">
                <tr><th className="px-4 py-3">Module / project</th><th className="px-4 py-3">Tester</th><th className="px-4 py-3">Assignment</th><th className="px-4 py-3">Latest test run</th><th className="px-4 py-3">GitHub</th></tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-t align-top">
                    <td className="px-4 py-3">
                      <div className="font-medium">{item.moduleName} ({item.moduleCode})</div>
                      <div className="text-xs text-muted">{item.projectName}</div>
                      {item.dueDate && <div className="mt-1 text-xs text-muted">Due {item.dueDate}</div>}
                    </td>
                    <td className="px-4 py-3 text-sm">{item.assigneeName}<div className="text-xs text-muted">Assigned by {item.assignedByName}</div></td>
                    <td className="px-4 py-3"><StatusBadge value={item.status} /></td>
                    <td className="px-4 py-3 text-sm">
                      {item.latestRunId ? <>
                        <Link href={`/runs/${item.latestRunId}`} className="font-medium underline">Run #{item.latestRunId}</Link>
                        <div className="mt-1"><StatusBadge value={item.latestRunStatus ?? "UNKNOWN"} /></div>
                        {(item.latestGateStatus || item.latestSuiteStatus) && <div className="mt-1 text-xs text-muted">Gate: {item.latestGateStatus || "—"} · Module tests: {item.latestSuiteStatus || "—"}</div>}
                        {item.latestTestsTotal !== null && <div className="mt-1 text-xs text-muted">{item.latestTestsPassed} passed · {item.latestTestsFailed} failed · {item.latestTestsSkipped} skipped / {item.latestTestsTotal}</div>}
                        {item.latestBranch && <div className="mt-1 max-w-48 truncate font-mono text-xs text-muted">{item.latestBranch} {item.latestCommitSha ? `· ${item.latestCommitSha.slice(0, 8)}` : ""}</div>}
                      </> : <span className="text-sm text-muted">No linked run yet</span>}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {item.latestPullRequestUrl && <a className="ui-link block" href={item.latestPullRequestUrl} target="_blank" rel="noreferrer">Pull request ↗</a>}
                      {item.latestReportUrl && <a className="ui-link block" href={item.latestReportUrl} target="_blank" rel="noreferrer">CI report ↗</a>}
                      {!item.latestPullRequestUrl && !item.latestReportUrl && <span className="text-muted">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

export default function TeamWorkPage() {
  return (
    <Suspense fallback={<ConnectivityFallback variant="table" rows={5} cols={5} />}>
      <TeamWorkContent />
    </Suspense>
  );
}
