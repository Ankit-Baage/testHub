import Link from "next/link";
import { Suspense } from "react";
import { TrendingUp } from "lucide-react";
import { PageHeader } from "../../../components/ui/PageHeader";
import { PageSkeleton } from "../../../components/ui/PageSkeleton";
import { requireUser } from "../../../lib/auth/session";
import { listProjectsForUser } from "../../../lib/data/projects";
import { canAccessProject } from "../../../lib/data/access";
import { getTrendsOverview, parseTrendRange, trendRanges, type TrendSeries } from "../../../lib/data/trends";
import { SelectField } from "../../../components/ui/SelectField";

export const metadata = { title: "Trends — TestHub" };

type Props = { searchParams: Promise<{ days?: string; projectId?: string }> };

function barClass(status: string): string {
  if (status === "PASS" || status === "COMPLETED" || status === "APPROVED") return "bg-success";
  if (status === "FAIL" || status === "FAILED" || status === "CHANGES_REQUESTED") return "bg-danger";
  if (status === "BLOCKED" || status === "CANCELLED") return "bg-warning";
  if (status === "RUNNING") return "bg-info";
  return "bg-muted";
}

function SeriesCard({ series }: { series: TrendSeries }) {
  const activeStatuses = series.statuses.filter((s) => series.totals[s] > 0);
  const max = Math.max(1, ...series.points.map((p) => p.total));
  const activePoints = series.points.filter((p) => p.total > 0).reverse();

  return (
    <section className="ui-card p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-medium">{series.title}</h2>
        <span className="text-sm text-muted">{series.total} total</span>
      </div>

      {activeStatuses.length === 0 ? (
        <p className="mt-3 text-sm text-muted">No records in this range.</p>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted">
            {activeStatuses.map((s) => (
              <span key={s} className="inline-flex items-center gap-1">
                <span className={`inline-block h-2 w-2 rounded-sm ${barClass(s)}`} />
                {s}: {series.totals[s]}
              </span>
            ))}
          </div>

          <div className="mt-4 space-y-1">
            {series.points.map((point) => (
              <div key={point.date} className="flex items-center gap-2 text-xs" title={`${point.date}: ${point.total} records`}>
                <span className="w-20 shrink-0 text-muted">{point.date.slice(5)}</span>
                <div className="flex h-3 min-w-0 flex-1 overflow-hidden rounded bg-gray-100">
                  {activeStatuses.map((s) => {
                    const count = point.statuses[s] ?? 0;
                    if (count === 0) return null;
                    return (
                      <div
                        key={s}
                        className={barClass(s)}
                        style={{ width: `${(count / max) * 100}%` }}
                        title={`${s}: ${count}`}
                      />
                    );
                  })}
                </div>
                <span className="w-6 shrink-0 text-right text-muted">{point.total || ""}</span>
              </div>
            ))}
          </div>

          <div className="mt-4 max-h-56 overflow-auto rounded border">
            <table className="min-w-full text-left text-xs">
              <thead className="bg-soft text-muted">
                <tr>
                  <th className="px-2 py-1 pr-3">Date</th>
                  <th className="px-2 py-1 pr-3">Total</th>
                  {activeStatuses.map((s) => <th key={s} className="px-2 py-1 pr-3">{s}</th>)}
                </tr>
              </thead>
              <tbody>
                {activePoints.map((point) => (
                  <tr key={point.date} className="border-t">
                    <td className="px-2 py-1 pr-3">{point.date}</td>
                    <td className="px-2 py-1 pr-3">{point.total}</td>
                    {activeStatuses.map((s) => <td key={s} className="px-2 py-1 pr-3">{point.statuses[s] ?? 0}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

async function TrendsContent({ searchParams }: Props) {
  const user = await requireUser();
  const sp = await searchParams;
  const days = parseTrendRange(sp.days);
  const requestedProjectId = sp.projectId && /^\d+$/.test(sp.projectId) ? Number(sp.projectId) : null;
  const projectId = requestedProjectId && (await canAccessProject(user, requestedProjectId)) ? requestedProjectId : null;

  const [projects, overview] = await Promise.all([
    listProjectsForUser(user),
    getTrendsOverview(user, { days, projectId }),
  ]);

  return (
    <>
      <PageHeader
        title="Trends"
        description={
          <>
            {overview.scope === "admin"
              ? "Workspace-wide daily counts from real stored records."
              : "Your scoped daily counts from real stored records."}
            {" "}No estimated or fabricated data.
          </>
        }
        icon={TrendingUp}
      />

      <section className="ui-card p-4">
        <h2 className="font-medium">Filters</h2>
        <form className="mt-3 flex flex-wrap items-end gap-3" method="get">
          <div className="min-w-[180px]">
            <SelectField
              name="days"
              label="Range"
              defaultValue={String(days)}
              options={trendRanges.map((n) => ({ value: String(n), label: `Last ${n} days` }))}
            />
          </div>
          <div className="min-w-[240px]">
            <SelectField
              name="projectId"
              label="Project"
              defaultValue={projectId ? String(projectId) : ""}
              options={[{ value: "", label: "All visible projects" }, ...projects.map((p) => ({ value: String(p.id), label: p.name }))]}
            />
          </div>
          <button type="submit" className="ui-btn-secondary">Apply</button>
          <Link href="/analytics" className="px-2 py-2 text-sm text-muted underline">Analytics overview</Link>
        </form>
        {projectId && overview.projectName && (
          <p className="mt-3 text-sm text-muted">Showing: {overview.projectName}</p>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        {overview.series.map((series) => <SeriesCard key={series.key} series={series} />)}
      </div>

      <section className="ui-card p-4 text-sm text-muted">
        <h2 className="font-semibold text-ink">Notes</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Buckets are calendar days (UTC); days with no real records are shown as empty.</li>
          <li>Manual executions reflect your own records for testers; admins see the workspace.</li>
          <li>Automated run counts reflect stored run statuses, not inferred test results.</li>
          <li>Report counts reflect real report records and statuses.</li>
        </ul>
      </section>
    </>
  );
}

export default function TrendsPage({ searchParams }: Props) {
  return (
    <main className="space-y-6">
      <Suspense fallback={<PageSkeleton />}>
        <TrendsContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
