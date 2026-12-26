import Link from "next/link";
import { Suspense } from "react";
import { ShieldCheck } from "lucide-react";
import { PageHeader } from "../../../components/ui/PageHeader";
import { PageSkeleton } from "../../../components/ui/PageSkeleton";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { requireUser } from "../../../lib/auth/session";
import { getQualityOverview } from "../../../lib/data/quality";
import { listProjectGateSummaries } from "../../../lib/data/quality-gates";

export const metadata = { title: "Quality signals — TestHub" };

function fmt(d: Date | null) {
  return d ? d.toISOString().slice(0, 19).replace("T", " ") : "—";
}

async function QualityContent() {
  const user = await requireUser();
  const [data, gateSummaries] = await Promise.all([
    getQualityOverview(user),
    listProjectGateSummaries(user),
  ]);

  return (
    <>
      <PageHeader
        title="Quality signals"
        description={
          <>
            {data.scope === "admin"
              ? "Admin view of real execution/report signals across the workspace."
              : "Your scoped quality signals based on real records you can access."}
            {" "}No fake metrics.
          </>
        }
        icon={ShieldCheck}
      />

      <section className="ui-card p-4">
        <h2 className="font-medium">Quality gates (by project)</h2>
        <p className="mt-1 text-sm text-muted">Evaluated from real stored records. Configure policies on each project page.</p>
        {gateSummaries.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No quality gate policies configured for visible projects.</p>
        ) : (
          <div className="mt-3 space-y-4">
            {gateSummaries.map((project) => (
              <div key={project.projectId} className="rounded border p-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-medium">
                    <Link href={`/projects/${project.projectId}`} className="underline">{project.projectName}</Link>
                  </h3>
                  <span className="text-xs text-muted">
                    {project.evaluations.filter((e) => e.status === "PASS").length}/{project.evaluations.filter((e) => e.enabled).length} passing
                  </span>
                </div>
                <ul className="mt-2 space-y-1 text-sm">
                  {project.evaluations.map((g) => (
                    <li key={g.policyId} className="flex flex-wrap gap-x-2">
                      <StatusBadge value={g.status} />
                      <span>{g.name}</span>
                      <span className="text-muted">— {g.reason}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="ui-card p-4">
        <h2 className="font-medium">Manual executions needing attention (FAIL/BLOCKED)</h2>
        {data.attentionCaseExecutions.length === 0 ? <p className="mt-3 text-sm text-muted">No failed/blocked manual executions in scope.</p> : (
          <div className="mt-3 overflow-x-auto">
            <table className="ui-table">
              <thead className="text-muted"><tr><th className="py-2 pr-4">Case</th><th className="py-2 pr-4">Project</th><th className="py-2 pr-4">Status</th><th className="py-2 pr-4">Tester</th><th className="py-2">Executed</th></tr></thead>
              <tbody>
                {data.attentionCaseExecutions.map((r, i) => (
                  <tr key={`${r.testCaseId}-${i}`} className="border-t">
                    <td className="py-2 pr-4"><Link href={`/test-cases/${r.testCaseId}`} className="underline">#{r.testCaseId} {r.caseTitle}</Link></td>
                    <td className="py-2 pr-4">{r.projectName}</td>
                    <td className="py-2 pr-4"><StatusBadge value={r.status} /></td>
                    <td className="py-2 pr-4">{r.testerName}</td>
                    <td className="py-2 text-muted">{fmt(r.executedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="ui-card p-4">
        <h2 className="font-medium">Latest manual execution per test case</h2>
        <p className="mt-1 text-sm text-muted">Latest final manual execution per visible test case (scoped).</p>
        {data.latestCaseExecutions.length === 0 ? <p className="mt-3 text-sm text-muted">No final manual executions in scope.</p> : (
          <div className="mt-3 overflow-x-auto">
            <table className="ui-table">
              <thead className="text-muted"><tr><th className="py-2 pr-4">Case</th><th className="py-2 pr-4">Project</th><th className="py-2 pr-4">Latest status</th><th className="py-2 pr-4">Tester</th><th className="py-2">Executed</th></tr></thead>
              <tbody>
                {data.latestCaseExecutions.map((r) => (
                  <tr key={r.testCaseId} className="border-t">
                    <td className="py-2 pr-4"><Link href={`/test-cases/${r.testCaseId}`} className="underline">#{r.testCaseId} {r.caseTitle}</Link></td>
                    <td className="py-2 pr-4">{r.projectName}</td>
                    <td className="py-2 pr-4"><StatusBadge value={r.status} /></td>
                    <td className="py-2 pr-4">{r.testerName}</td>
                    <td className="py-2 text-muted">{fmt(r.executedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="ui-card p-4">
        <h2 className="font-medium">Automated runs needing attention (FAILED/CANCELLED)</h2>
        {data.attentionRuns.length === 0 ? <p className="mt-3 text-sm text-muted">No failed/cancelled runs in scope.</p> : (
          <div className="mt-3 overflow-x-auto">
            <table className="ui-table">
              <thead className="text-muted"><tr><th className="py-2 pr-4">Run</th><th className="py-2 pr-4">Project</th><th className="py-2 pr-4">Status</th><th className="py-2 pr-4">Finished</th><th className="py-2">Error</th></tr></thead>
              <tbody>
                {data.attentionRuns.map((r) => (
                  <tr key={r.id} className="border-t">
                    <td className="py-2 pr-4"><Link href={`/runs/${r.id}`} className="underline">#{r.id} {r.name}</Link></td>
                    <td className="py-2 pr-4">{r.projectName}</td>
                    <td className="py-2 pr-4"><StatusBadge value={r.status} /></td>
                    <td className="py-2 pr-4 text-muted">{fmt(r.finishedAt)}</td>
                    <td className="py-2 text-muted">{r.errorSummary || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="ui-card p-4">
        <h2 className="font-medium">{data.scope === "admin" ? "Reports awaiting review" : "Your reports needing attention"}</h2>
        {data.reportAttention.length === 0 ? <p className="mt-3 text-sm text-muted">{data.scope === "admin" ? "No submitted reports waiting for review." : "No draft/changes-requested reports."}</p> : (
          <div className="mt-3 overflow-x-auto">
            <table className="ui-table">
              <thead className="text-muted"><tr><th className="py-2 pr-4">Report</th><th className="py-2 pr-4">Project</th><th className="py-2 pr-4">Status</th><th className="py-2 pr-4">Author</th><th className="py-2">Updated</th></tr></thead>
              <tbody>
                {data.reportAttention.map((r) => (
                  <tr key={r.id} className="border-t">
                    <td className="py-2 pr-4"><Link href={`/reports/${r.id}`} className="underline">#{r.id} {r.title}</Link></td>
                    <td className="py-2 pr-4">{r.projectName}</td>
                    <td className="py-2 pr-4"><StatusBadge value={r.status} /></td>
                    <td className="py-2 pr-4">{r.authorName}</td>
                    <td className="py-2 text-muted">{fmt(r.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

export default function QualityPage() {
  return (
    <main className="space-y-6">
      <Suspense fallback={<PageSkeleton />}>
        <QualityContent />
      </Suspense>
    </main>
  );
}
