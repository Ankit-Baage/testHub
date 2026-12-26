import { Suspense } from "react";
import { BarChart3 } from "lucide-react";
import { PageHeader } from "../../../components/ui/PageHeader";
import { PageSkeleton } from "../../../components/ui/PageSkeleton";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { requireUser } from "../../../lib/auth/session";
import { getAnalyticsOverview } from "../../../lib/data/analytics";

export const metadata = { title: "Analytics — TestHub" };

function StatusTable({ rows }: { rows: { status: string; count: number }[] }) {
  if (rows.length === 0) return <p className="mt-2 text-sm text-muted">No records yet.</p>;
  return (
    <table className="mt-2 ui-table">
      <thead className="text-muted">
        <tr><th className="py-1 pr-4">Status</th><th className="py-1">Count</th></tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.status} className="border-t">
            <td className="py-1 pr-4"><StatusBadge value={r.status} /></td>
            <td className="py-1">{r.count}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Card({ title, total, last30Days, children }: { title: string; total: number; last30Days: number; children: React.ReactNode }) {
  return (
    <section className="ui-card p-4">
      <h2 className="font-medium">{title}</h2>
      <div className="mt-2 ui-title">{total}</div>
      <p className="text-xs text-muted">Total real records · {last30Days} in last 30 days</p>
      {children}
    </section>
  );
}

async function AnalyticsContent() {
  const user = await requireUser();
  const data = await getAnalyticsOverview(user);

  return (
    <>
      <PageHeader
        title="Analytics"
        description={
          <>
            {data.scope === "admin"
              ? "Admin overview across real records in the local workspace."
              : "Your scoped overview. Counts include only records you can access."}
            {" "}No fake or estimated metrics.
          </>
        }
        icon={BarChart3}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <section className="ui-card p-4">
          <div className="text-sm text-muted">Visible projects</div>
          <div className="mt-2 ui-title">{data.projects}</div>
        </section>
        <section className="ui-card p-4">
          <div className="text-sm text-muted">Visible modules</div>
          <div className="mt-2 ui-title">{data.modules}</div>
        </section>
        <section className="ui-card p-4">
          <div className="text-sm text-muted">Visible test cases</div>
          <div className="mt-2 ui-title">{data.testCases}</div>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Manual executions" total={data.manualExecutions.total} last30Days={data.manualExecutions.last30Days}>
          <StatusTable rows={data.manualExecutions.byStatus} />
        </Card>
        <Card title="Automated runs" total={data.runs.total} last30Days={data.runs.last30Days}>
          <StatusTable rows={data.runs.byStatus} />
        </Card>
        <Card title="Reports" total={data.reports.total} last30Days={data.reports.last30Days}>
          <StatusTable rows={data.reports.byStatus} />
        </Card>
      </div>

      <section className="ui-card p-4 text-sm text-muted">
        <h2 className="font-semibold text-ink">Notes</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Manual execution counts reflect recorded manual execution records{data.scope === "tester" ? " created by you" : ""}.</li>
          <li>Run counts reflect real run records and their stored statuses.</li>
          <li>Report counts reflect real report records (draft/submitted/approved/changes requested).</li>
          <li>This page does not rank testers or score performance.</li>
        </ul>
      </section>
    </>
  );
}

export default function AnalyticsPage() {
  return (
    <main className="space-y-6">
      <Suspense fallback={<PageSkeleton />}>
        <AnalyticsContent />
      </Suspense>
    </main>
  );
}
