import Link from "next/link";
import { Suspense } from "react";
import { GitBranch } from "lucide-react";
import { PageHeader } from "../../../components/ui/PageHeader";
import { ConnectivityFallback } from "../../../components/ui/ConnectivityFallback";
import { requireUser } from "../../../lib/auth/session";
import { listRepoRunsForUser } from "../../../lib/data/repo-runs";
import { formatDurationMs } from "../../../lib/repo-runs/plan";
import { RepoRunForm } from "../../../features/repo-runs/RepoRunForm";
import { RepoRunsTable } from "../../../features/repo-runs/RepoRunsTable";

export const metadata = { title: "Repo Test Runs — TestHub" };

async function RepoRunsContent() {
  const user = await requireUser();
  const runs = await listRepoRunsForUser(user, 50);

  return (
    <main className="space-y-6">
      <PageHeader
        title="Repository test runs"
        description="Run the Test Hub minimum gate and the project’s own tests from a trusted Git URL or an allowed local folder. Step logs and report folders are stored for every run."
        icon={GitBranch}
      />

      <RepoRunForm />

      <section className="animate-enter space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-ink">Recent test runs</h2>
            <p className="mt-0.5 text-xs text-muted">Live status updates with expandable step logs.</p>
          </div>
          <Link href="/run-reports" className="ui-link text-xs">Browse run reports →</Link>
        </div>
        <RepoRunsTable
          runs={runs.map((run) => ({
            id: run.id,
            sourceType: run.sourceType,
            repoUrlDisplay: run.repoUrlDisplay,
            branch: run.branch,
            status: run.status,
            requestedByName: run.requestedByName,
            duration: formatDurationMs(run.totalDurationMs),
            createdAt: run.createdAt.toISOString().slice(0, 19).replace("T", " "),
          }))}
        />
      </section>
    </main>
  );
}

export default function RepoRunsPage() {
  return (
    <Suspense fallback={<ConnectivityFallback variant="table" rows={5} cols={7} />}>
      <RepoRunsContent />
    </Suspense>
  );
}
