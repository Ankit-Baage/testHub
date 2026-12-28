import Link from "next/link";
import { Suspense } from "react";
import { FileArchive } from "lucide-react";
import { PageHeader } from "../../../components/ui/PageHeader";
import { ConnectivityFallback } from "../../../components/ui/ConnectivityFallback";
import { RecordTable, type RecordColumn } from "../../../components/ui/RecordTable";
import { requireUser } from "../../../lib/auth/session";
import { listRepoRunsForUser } from "../../../lib/data/repo-runs";
import { formatDurationMs } from "../../../lib/repo-runs/plan";

export const metadata = { title: "Run Reports — DevCrew" };

const columns: RecordColumn[] = [
  { key: "label", header: "Run", kind: "link", href: "/repo-runs/{id}", sortKey: "id" },
  { key: "source", header: "Source", kind: "badge", tone: "info" },
  { key: "status", header: "Status", kind: "status" },
  { key: "tests", header: "Parsed tests", kind: "muted" },
  { key: "duration", header: "Duration", kind: "muted" },
  {
    key: "reportLink",
    header: "Report folder",
    kind: "link",
    href: "/api/repo-runs/{id}/report?file=report.md",
    hrefKey: "hasReport",
  },
  { key: "finishedAt", header: "Finished", kind: "datetime" },
];

async function RunReportsContent() {
  const user = await requireUser();
  const runs = await listRepoRunsForUser(user, 100);

  return (
    <main className="space-y-6">
      <PageHeader
        title="Run reports"
        description="Per-run report folders with summary, step logs, and parsed test counts from real artifacts. Scoped to your access."
        icon={FileArchive}
        actions={<Link href="/repo-runs" className="ui-btn-secondary">Start a test run →</Link>}
      />
      <div className="animate-enter">
        <RecordTable
          rows={runs.map((run) => ({
            id: run.id,
            label: `#${run.id}`,
            source: run.sourceType,
            status: run.status,
            tests:
              run.testsTotal !== null
                ? `${run.testsPassed ?? 0} passed · ${run.testsFailed ?? 0} failed · ${run.testsSkipped ?? 0} skipped (${run.testResultsSource})`
                : "Not available",
            duration: formatDurationMs(run.totalDurationMs),
            reportLink: "View report.md",
            hasReport: run.reportDir ? 1 : 0,
            finishedAt: run.finishedAt ? run.finishedAt.toISOString().slice(0, 19).replace("T", " ") : "—",
          }))}
          columns={columns}
          searchPlaceholder="Search run reports by source, status, or test counts..."
          emptyTitle="No run reports yet"
          emptyDescription="Reports are created automatically when a repo/local run finishes."
          caption="Run reports"
        />
      </div>
    </main>
  );
}

export default function RunReportsPage() {
  return (
    <Suspense fallback={<ConnectivityFallback variant="table" rows={5} cols={7} />}>
      <RunReportsContent />
    </Suspense>
  );
}
