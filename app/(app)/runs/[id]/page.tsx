import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PlayCircle } from "lucide-react";
import { PageHeader } from "../../../../components/ui/PageHeader";
import { PageSkeleton } from "../../../../components/ui/PageSkeleton";
import { StatusBadge } from "../../../../components/ui/StatusBadge";
import { assignmentDetailHref } from "../../../../lib/data/assignment-route";
import { requireUser } from "../../../../lib/auth/session";
import { isAdmin } from "../../../../config/auth";
import { getRunById, listRunLogs, listRunArtifacts } from "../../../../lib/data/runs";
import { ActionForm } from "../../../../components/ui/ActionForm";
import { cancelRunAction } from "../../../../features/runs/actions";

export const metadata = { title: "Run — DevCrew" };

type Props = { params: Promise<{ id: string }> };

async function RunDetailContent({ params }: Props) {
  const { id } = await params;
  const runId = Number(id);
  if (!Number.isInteger(runId) || runId <= 0) notFound();

  const user = await requireUser();
  const run = await getRunById(user, runId);
  if (!run) notFound();

  const [logs, artifacts] = await Promise.all([listRunLogs(run.id), listRunArtifacts(run.id)]);
  const admin = isAdmin(user.role);
  const canCancel = admin && ["PENDING", "QUEUED", "RUNNING"].includes(run.status);

  return (
    <main className="space-y-6">
      <PageHeader
        title={`Run #${run.id}: ${run.name}`}
        description={
          <>
            <Link href="/runs" className="ui-link">Runs</Link> /{" "}
            <Link href={`/projects/${run.projectId}`} className="ui-link">{run.projectName}</Link>
            <br />
            Source: {run.source} · Trigger: {run.trigger}
            <span className="ml-2 inline-flex align-middle"><StatusBadge value={run.status} /></span>
          </>
        }
        icon={PlayCircle}
      />

      <section className="ui-card p-4">
        <h2 className="font-medium">Details</h2>
        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-muted">Command label</dt><dd>{run.commandLabel || "—"}</dd></div>
          <div><dt className="text-muted">Environment</dt><dd>{run.environmentName || "—"}</dd></div>
          {run.moduleName && <div><dt className="text-muted">Module</dt><dd>{run.moduleName}{run.moduleCode ? ` (${run.moduleCode})` : ""}</dd></div>}
          <div><dt className="text-muted">Triggered by</dt><dd>{run.triggeredByName || "—"}</dd></div>
          <div><dt className="text-muted">Cancel requested</dt><dd>{run.cancelRequestedAt ? run.cancelRequestedAt.toISOString().slice(0, 19).replace("T", " ") : "—"}</dd></div>
          <div><dt className="text-muted">Started</dt><dd>{run.startedAt ? run.startedAt.toISOString().slice(0, 19).replace("T", " ") : "—"}</dd></div>
          <div><dt className="text-muted">Finished</dt><dd>{run.finishedAt ? run.finishedAt.toISOString().slice(0, 19).replace("T", " ") : "—"}</dd></div>
          {run.externalSource && <div><dt className="text-muted">Integration source / run</dt><dd>{run.externalSource} · {run.externalRunId}</dd></div>}
          {run.externalActor && <div><dt className="text-muted">Run submitted by</dt><dd>{run.externalActor}</dd></div>}
          {run.branch && <div><dt className="text-muted">Branch / commit</dt><dd className="font-mono">{run.branch} · {run.commitSha.slice(0, 12) || "—"}</dd></div>}
          {run.assignmentId && <div><dt className="text-muted">Assigned module work</dt><dd><Link href="/work" className="underline">Assignment #{run.assignmentId}</Link>{run.moduleId ? ` · module #${run.moduleId}` : ""}</dd></div>}
          {run.testingAssignmentId && run.testingAssignmentPublicId && <div><dt className="text-muted">Testing assignment</dt><dd><Link href={assignmentDetailHref(run.testingAssignmentPublicId)} className="underline">Assignment #{run.testingAssignmentPublicId}</Link></dd></div>}
          {(run.minimumGateStatus || run.testSuiteStatus) && <div><dt className="text-muted">Gate / module tests</dt><dd>{run.minimumGateStatus || "—"} / {run.testSuiteStatus || "—"}</dd></div>}
          {run.testsTotal !== null && <div><dt className="text-muted">Test counts</dt><dd>{run.testsPassed} passed · {run.testsFailed} failed · {run.testsSkipped} skipped / {run.testsTotal}</dd></div>}
          {run.pullRequestUrl && <div><dt className="text-muted">Pull request</dt><dd><a className="underline" href={run.pullRequestUrl} target="_blank" rel="noreferrer">Open pull request ↗</a></dd></div>}
          {run.reportUrl && <div><dt className="text-muted">CI report</dt><dd><a className="underline" href={run.reportUrl} target="_blank" rel="noreferrer">Open test report ↗</a></dd></div>}
          <div className="sm:col-span-2"><dt className="text-muted">Summary</dt><dd className="whitespace-pre-wrap">{run.summary || "—"}</dd></div>
          <div className="sm:col-span-2"><dt className="text-muted">Error</dt><dd className="whitespace-pre-wrap">{run.errorSummary || "—"}</dd></div>
        </dl>
        {canCancel && (
          <div className="mt-4 border-t pt-4">
            <ActionForm action={cancelRunAction} submitLabel="Cancel run" pendingLabel="Cancelling..." variant="danger">
              <input type="hidden" name="runId" value={run.id} />
            </ActionForm>
          </div>
        )}
      </section>

      <section className="ui-card p-4">
        <h2 className="font-medium">Artifacts</h2>
        {artifacts.length === 0 ? (
          <p className="mt-3 text-sm text-muted">{run.trigger === "LOCAL" ? "No files were uploaded with this local run. Source files and console output stayed on the runner computer." : "No artifacts yet. The worker stores a log artifact when it finishes."}</p>
        ) : (
          <ul className="mt-3 list-disc pl-5 text-sm">
            {artifacts.map((a) => (
              <li key={a.id}>
                <a className="underline" href={`/api/artifacts/${a.id}`}>{a.originalName}</a>
                <span className="text-muted"> ({a.kind}, {a.mimeType}, {a.sizeBytes} bytes)</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="ui-card p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-medium">Logs</h2>
          <p className="text-xs text-muted">Refresh the page to see latest logs.</p>
        </div>
        {logs.length === 0 ? (
          <p className="mt-3 text-sm text-muted">{run.trigger === "LOCAL" ? "Console output was not uploaded with this local result." : "No logs yet."}</p>
        ) : (
          <pre className="mt-3 max-h-[480px] overflow-auto rounded bg-gray-950 p-3 text-xs text-gray-100 whitespace-pre-wrap">{logs.map((l) => `[${l.createdAt.toISOString()}] [${l.level}] ${l.message}`).join("\n")}</pre>
        )}
      </section>
    </main>
  );
}

export default function RunDetailPage({ params }: Props) {
  return (
    <Suspense fallback={<PageSkeleton cards={2} />}>
      <RunDetailContent params={params} />
    </Suspense>
  );
}
