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

export const metadata = { title: "Repo Test Runs — DevCrew" };

async function RepoRunsContent() {
  const user = await requireUser();
  const runs = await listRepoRunsForUser(user, 50);
  const workerEnabled = Boolean(process.env.REDIS_URL?.trim());
  const localRootsEnabled = Boolean(process.env.TESTHUB_LOCAL_PROJECT_ROOTS?.trim());

  return (
    <main className="space-y-6">
      <PageHeader
        title="Repository test runs"
        description="Run and track project test suites from GitHub repositories or local workstation push runs."
        icon={GitBranch}
      />

      {!workerEnabled && (
        <div className="ui-card ui-card-info p-4 text-sm text-ink">
          <p className="font-semibold">Cloud Mode — No Local Folder Storage Required</p>
          <p className="mt-1 text-xs text-muted">
            To test a local project without uploading folders, run <code className="rounded bg-surface px-1 py-0.5">npm run push-local-run -- --url &lt;VERCEL_URL&gt; --project &lt;ID&gt; --secret &lt;WEBHOOK_SECRET&gt; --cmd &quot;npm test&quot;</code> on your machine, or trigger tests from GitHub Actions via <code className="rounded bg-surface px-1 py-0.5">/api/webhooks/ci</code>.
          </p>
        </div>
      )}

      <RepoRunForm localRootsEnabled={localRootsEnabled} />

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
            projectName: run.projectName,
            projectCode: run.projectCode,
            moduleName: run.moduleName,
            moduleCode: run.moduleCode,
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
