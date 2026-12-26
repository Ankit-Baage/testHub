import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { CheckCircle2, CircleDashed, Clock3, GitBranch, Loader2, SkipForward, XCircle } from "lucide-react";
import { PageHeader } from "../../../../components/ui/PageHeader";
import { ConnectivityFallback } from "../../../../components/ui/ConnectivityFallback";
import { Collapsible } from "../../../../components/ui/Collapsible";
import { Progress } from "../../../../components/ui/Progress";
import { StatusAlert } from "../../../../components/ui/StatusAlert";
import { StatusBadge } from "../../../../components/ui/StatusBadge";
import { ActionForm } from "../../../../components/ui/ActionForm";
import { requireUser } from "../../../../lib/auth/session";
import { isAdmin } from "../../../../config/auth";
import { getRepoRunById, listRepoRunSteps } from "../../../../lib/data/repo-runs";
import { listRunReportFiles } from "../../../../lib/data/run-reports";
import { formatDurationMs } from "../../../../lib/repo-runs/plan";
import { cancelRepoRunAction } from "../../../../features/repo-runs/actions";
import { AutoRefresh } from "../../../../features/repo-runs/AutoRefresh";

export const metadata = { title: "Repo Run — TestHub" };

type Props = { params: Promise<{ id: string }> };

function StepIcon({ status }: { status: string }) {
  if (status === "PASSED") return <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />;
  if (status === "FAILED") return <XCircle className="h-5 w-5 text-red-600" aria-hidden="true" />;
  if (status === "RUNNING") return <Loader2 className="h-5 w-5 animate-spin text-brand" aria-hidden="true" />;
  if (status === "SKIPPED") return <SkipForward className="h-5 w-5 text-amber-600" aria-hidden="true" />;
  if (status === "CANCELLED") return <XCircle className="h-5 w-5 text-muted" aria-hidden="true" />;
  return <CircleDashed className="h-5 w-5 text-muted" aria-hidden="true" />;
}

function stepBorder(status: string): string {
  if (status === "PASSED") return "border-emerald-200 bg-emerald-50/40";
  if (status === "FAILED") return "border-red-200 bg-red-50/40";
  if (status === "RUNNING") return "border-brand/30 bg-brand-soft/30 ring-1 ring-brand/10";
  if (status === "SKIPPED") return "border-amber-200 bg-amber-50/40";
  if (status === "CANCELLED") return "border-line bg-surface-2/60";
  return "border-line bg-surface";
}

async function RepoRunDetailContent({ params }: Props) {
  const { id } = await params;
  const runId = Number(id);
  if (!Number.isInteger(runId) || runId <= 0) notFound();

  const user = await requireUser();
  const run = await getRepoRunById(user, runId);
  if (!run) notFound();
  const steps = await listRepoRunSteps(run.id);
  const reportFiles = listRunReportFiles(run);
  const reportUrl = (file: string, download = false) =>
    `/api/repo-runs/${run.id}/report?file=${encodeURIComponent(file)}${download ? "&download=1" : ""}`;
  const active = run.status === "QUEUED" || run.status === "RUNNING";
  const canCancel = active && (isAdmin(user.role) || run.requestedBy === user.id);

  const passed = steps.filter((s) => s.status === "PASSED").length;
  const failed = steps.filter((s) => s.status === "FAILED").length;
  const skipped = steps.filter((s) => s.status === "SKIPPED").length;

  return (
    <main className="space-y-6">
      <AutoRefresh active={active} intervalMs={3000} />
      <PageHeader
        title={`Repo run #${run.id}`}
        description={
          <>
            <Link href="/repo-runs" className="ui-link">Repo runs</Link>
            <span className="mx-2 text-muted">/</span>
            <span className="break-all">{run.repoUrlDisplay}</span>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="ui-badge ui-badge-info">{run.sourceType === "LOCAL" ? "Local folder" : "Git URL"}</span>
              {run.sourceType === "GIT" && <span className="ui-badge ui-badge-neutral">{run.branch}</span>}
              <StatusBadge value={run.status} />
              {active && <span className="text-xs text-muted">Auto-refreshing every 3s…</span>}
            </div>
          </>
        }
        icon={GitBranch}
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="ui-card p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Overall result</p>
          <div className="mt-2 flex items-center gap-2">
            <StatusBadge value={run.status} />
            <span className="text-sm text-ink">{run.summary || (active ? "Run in progress..." : "—")}</span>
          </div>
        </div>
        <div className="ui-card p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Duration</p>
          <p className="mt-2 text-lg font-semibold text-ink">{formatDurationMs(run.totalDurationMs)}</p>
          <p className="text-xs text-muted">30 min total limit</p>
        </div>
        <div className="ui-card p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Steps</p>
          <p className="mt-2 text-sm text-ink">
            <span className="font-semibold text-emerald-700">{passed} passed</span>
            <span className="mx-1 text-muted">·</span>
            <span className="font-semibold text-red-700">{failed} failed</span>
            <span className="mx-1 text-muted">·</span>
            <span className="font-semibold text-amber-700">{skipped} skipped</span>
          </p>
          <Progress
            value={steps.filter((s) => ["PASSED", "FAILED", "SKIPPED"].includes(s.status)).length}
            max={steps.length || 1}
            tone={failed > 0 ? "danger" : active ? "brand" : "success"}
            label="Step completion"
            className="mt-2.5"
          />
          {run.testsTotal !== null && (
            <p className="mt-1.5 text-xs text-muted">
              Parsed tests ({run.testResultsSource}): {run.testsPassed ?? 0} passed · {run.testsFailed ?? 0} failed · {run.testsSkipped ?? 0} skipped
            </p>
          )}
        </div>
        <div className="ui-card p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Requested by</p>
          <p className="mt-2 text-sm font-medium text-ink">{run.requestedByName ?? "—"}</p>
          <p className="text-xs text-muted">{run.createdAt.toISOString().slice(0, 19).replace("T", " ")}</p>
        </div>
      </section>

      {run.errorSummary && (
        <StatusAlert tone="error" title="Run error">
          {run.errorSummary}
        </StatusAlert>
      )}

      <section className="ui-card p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-medium text-ink">Step timeline</h2>
            <p className="mt-1 text-sm text-muted">
              {run.sourceType === "LOCAL"
                ? "Verify local folder → skip install (as-is) → minimum gate → repository tests."
                : "Clone → install dependencies → minimum gate → repository tests."}
            </p>
          </div>
          {canCancel && (
            <ActionForm action={cancelRepoRunAction} submitLabel="Cancel run" pendingLabel="Cancelling..." variant="danger">
              <input type="hidden" name="runId" value={run.id} />
            </ActionForm>
          )}
        </div>

        <div className="mt-5 space-y-3">
          {steps.map((step, index) => {
            const isNoTests = step.status === "SKIPPED" && /no test found/i.test(step.skipReason || step.summary);
            return (
              <div key={step.id} className={`rounded-xl border p-4 transition ${stepBorder(step.status)}`}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="mt-0.5 shrink-0">{StepIcon({ status: step.status })}</div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wide text-muted">Step {index + 1}</span>
                        <h3 className="font-semibold text-ink">{step.label}</h3>
                        <StatusBadge value={step.status} />
                        {isNoTests && <span className="ui-badge ui-badge-warning">No test found</span>}
                      </div>
                      <p className="mt-1 text-sm text-muted">
                        {step.summary || step.skipReason || (step.status === "RUNNING" ? "Running..." : step.status === "PENDING" ? "Waiting..." : "—")}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 text-xs text-muted">
                    <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{formatDurationMs(step.durationMs)}</span>
                  </div>
                </div>

                <Collapsible title="Step logs" meta="Output" className="mt-3">
                  <pre className="max-h-[320px] overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] leading-5 text-slate-100 whitespace-pre-wrap">{step.logText || "No logs captured for this step."}</pre>
                </Collapsible>
              </div>
            );
          })}
        </div>
      </section>

      <section className="ui-card p-4">
        <h2 className="font-medium text-ink">Run metadata</h2>
        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-muted">Source type</dt><dd>{run.sourceType}</dd></div>
          <div><dt className="text-muted">{run.sourceType === "LOCAL" ? "Local folder" : "Repository"}</dt><dd className="break-all">{run.repoUrlDisplay}</dd></div>
          <div><dt className="text-muted">Branch</dt><dd>{run.sourceType === "LOCAL" ? "working tree (as-is)" : run.branch}</dd></div>
          <div><dt className="text-muted">Default branch</dt><dd>{run.defaultBranch || "—"}</dd></div>
          <div><dt className="text-muted">Provider</dt><dd>{run.provider}</dd></div>
          <div><dt className="text-muted">Report folder</dt><dd className="break-all">{run.reportDir || "Not generated yet"}</dd></div>
          <div><dt className="text-muted">Started</dt><dd>{run.startedAt ? run.startedAt.toISOString().slice(0, 19).replace("T", " ") : "—"}</dd></div>
          <div><dt className="text-muted">Finished</dt><dd>{run.finishedAt ? run.finishedAt.toISOString().slice(0, 19).replace("T", " ") : "—"}</dd></div>
        </dl>
      </section>

      <section className="ui-card p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-medium text-ink">Run report folder</h2>
            <p className="mt-1 text-sm text-muted">
              {run.reportDir ? `${run.reportDir} — summary, step logs, and test result artifacts.` : "The report folder is created when the run finishes."}
            </p>
          </div>
          {reportFiles.length > 0 && (
            <a className="ui-btn-secondary text-xs" href={reportUrl("report.md", true)}>
              Download report.md
            </a>
          )}
        </div>
        {reportFiles.length === 0 ? (
          <p className="ui-empty mt-3">No report files yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line rounded-xl border border-line">
            {reportFiles.map((file) => (
              <li key={file.relativePath} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                <a className="ui-link break-all font-mono text-xs" href={reportUrl(file.relativePath)}>
                  {file.relativePath}
                </a>
                <div className="flex items-center gap-3 text-xs text-muted">
                  <span>{file.sizeBytes.toLocaleString()} B</span>
                  <a className="ui-link" href={reportUrl(file.relativePath, true)}>Download</a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

export default function RepoRunDetailPage({ params }: Props) {
  return (
    <Suspense fallback={<ConnectivityFallback variant="table" rows={4} cols={4} />}>
      <RepoRunDetailContent params={params} />
    </Suspense>
  );
}
