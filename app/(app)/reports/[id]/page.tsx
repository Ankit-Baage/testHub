import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { FileText } from "lucide-react";
import { PageHeader } from "../../../../components/ui/PageHeader";
import { PageSkeleton } from "../../../../components/ui/PageSkeleton";
import { StatusBadge } from "../../../../components/ui/StatusBadge";
import { requireUser } from "../../../../lib/auth/session";
import { isAdmin, isTechLead } from "../../../../config/auth";
import {
  getReportById,
  listReportVersions,
  getReportVersionById,
  listReportVersionManualExecutions,
  listReportVersionRuns,
  listReportReviews,
  listReportComments,
  listEligibleManualExecutions,
  listEligibleRuns,
} from "../../../../lib/data/reports";
import { ActionForm } from "../../../../components/ui/ActionForm";
import { ReportForm } from "../../../../components/ui/ReportForm";
import { SelectField } from "../../../../components/ui/SelectField";
import { TextAreaField } from "../../../../components/ui/TextAreaField";
import { TextField } from "../../../../components/ui/TextField";
import { addReportCommentAction, reviewReportAction, resubmitReportAction, setReportPublishedAction } from "../../../../features/reports/actions";

export const metadata = { title: "Report — DevCrew" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ version?: string }> };

async function ReportDetailContent({ params, searchParams }: Props) {
  const { id } = await params;
  const reportId = Number(id);
  if (!Number.isInteger(reportId) || reportId <= 0) notFound();
  const sp = await searchParams;

  const user = await requireUser();
  const report = await getReportById(user, reportId);
  if (!report) notFound();

  const versions = await listReportVersions(report.id);
  const selectedVersionId = sp.version && /^\d+$/.test(sp.version) ? Number(sp.version) : (report.latestVersionId ?? versions[0]?.id ?? null);
  const selectedVersion = selectedVersionId ? await getReportVersionById(report.id, selectedVersionId) : null;
  const [versionExecutions, versionRuns, reviews, comments] = await Promise.all([
    selectedVersion ? listReportVersionManualExecutions(selectedVersion.id) : Promise.resolve([]),
    selectedVersion ? listReportVersionRuns(selectedVersion.id) : Promise.resolve([]),
    listReportReviews(report.id),
    listReportComments(report.id),
  ]);

  const admin = isAdmin(user.role);
  const canPublish = admin || isTechLead(user.role);
  const canReview = admin && report.status === "SUBMITTED" && selectedVersion?.id === report.latestVersionId;
  const canResubmit = report.authorId === user.id && (report.status === "DRAFT" || report.status === "CHANGES_REQUESTED");

  const [eligibleExecutions, eligibleRuns] = canResubmit
    ? await Promise.all([
        listEligibleManualExecutions(user, report.projectId, report.moduleId),
        listEligibleRuns(user, report.projectId),
      ])
    : [[], []];

  const selectedManualIds = new Set(versionExecutions.map((e) => e.id));
  const selectedRunIds = new Set(versionRuns.map((r) => r.id));

  return (
    <main className="space-y-6">
      <PageHeader
        title={report.title}
        description={
          <>
            <Link href="/reports" className="ui-link">Reports</Link> /{" "}
            <Link href={`/projects/${report.projectId}`} className="ui-link">{report.projectName}</Link>
            <br />
            Author: {report.authorName} · Module: {report.moduleName ?? "All / not specified"}
            <span className="ml-2 inline-flex align-middle"><StatusBadge value={report.status} /></span>
          </>
        }
        icon={FileText}
      />

      {canPublish && <section className="ui-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="font-medium">Organization publication</h2>
          <p className="mt-1 text-sm text-muted">{report.isPublished ? "Published as an official report for all active organization members." : "Tester work is already shared with active organization members. Publish this report to mark it as an official report."}</p>
        </div>
        <ActionForm action={setReportPublishedAction} submitLabel={report.isPublished ? "Unpublish report" : "Publish report"} className="flex items-center gap-2">
          <input type="hidden" name="reportId" value={report.id} />
          <input type="hidden" name="published" value={String(!report.isPublished)} />
        </ActionForm>
      </section>}

      <section className="ui-card p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-medium">Version snapshot</h2>
          <form method="get" className="flex items-end gap-2 text-sm">
            <div className="min-w-[180px]">
              <SelectField name="version" label="Version" defaultValue={selectedVersion ? String(selectedVersion.id) : ""} options={versions.map((v) => ({ value: String(v.id), label: `v${v.versionNumber}${v.id === report.latestVersionId ? " (latest)" : ""}` }))} />
            </div>
            <button type="submit" className="ui-btn-secondary">View</button>
          </form>
        </div>

        {!selectedVersion ? (
          <p className="mt-3 text-sm text-muted">No version found.</p>
        ) : (
          <div className="mt-3 space-y-3 text-sm">
            <dl className="grid gap-3 sm:grid-cols-2">
              <div><dt className="text-muted">Version</dt><dd>v{selectedVersion.versionNumber}</dd></div>
              <div><dt className="text-muted">Submitted</dt><dd>{selectedVersion.submittedAt ? selectedVersion.submittedAt.toISOString().slice(0, 19).replace("T", " ") : "Draft (not submitted)"}</dd></div>
              <div><dt className="text-muted">Testing date</dt><dd>{selectedVersion.testingDate ?? "—"}</dd></div>
              <div><dt className="text-muted">Environment / Build</dt><dd>{selectedVersion.environmentName || "—"} / {selectedVersion.buildVersion || "—"}</dd></div>
              <div><dt className="text-muted">Source scope</dt><dd>{selectedVersion.sourceScope}</dd></div>
              <div><dt className="text-muted">Manual totals (from selected final executions)</dt><dd>Pass {selectedVersion.totalPassed} · Fail {selectedVersion.totalFailed} · Blocked {selectedVersion.totalBlocked} · Skipped {selectedVersion.totalSkipped}</dd></div>
            </dl>
            <div><div className="text-muted">Summary</div><p className="whitespace-pre-wrap">{selectedVersion.summary || "—"}</p></div>
            <div><div className="text-muted">Issues</div><p className="whitespace-pre-wrap">{selectedVersion.issues || "—"}</p></div>
            <div><div className="text-muted">Observations</div><p className="whitespace-pre-wrap">{selectedVersion.observations || "—"}</p></div>
            <div><div className="text-muted">Recommendation</div><p className="whitespace-pre-wrap">{selectedVersion.recommendation || "—"}</p></div>
          </div>
        )}
      </section>

      <section className="ui-card p-4">
        <h2 className="font-medium">Included manual executions</h2>
        {versionExecutions.length === 0 ? <p className="mt-3 text-sm text-muted">No manual executions included.</p> : (
          <div className="mt-3 overflow-x-auto">
            <table className="ui-table">
              <thead className="text-muted"><tr><th className="py-2 pr-4">Case</th><th className="py-2 pr-4">Status</th><th className="py-2 pr-4">Tester</th><th className="py-2">Completed</th></tr></thead>
              <tbody>
                {versionExecutions.map((e) => (
                  <tr key={e.id} className="border-t">
                    <td className="py-2 pr-4"><Link href={`/test-cases/${e.testCaseId}`} className="underline">#{e.testCaseId} {e.caseTitle}</Link></td>
                    <td className="py-2 pr-4"><StatusBadge value={e.status} /></td>
                    <td className="py-2 pr-4">{e.testerName}</td>
                    <td className="py-2 text-muted">{e.completedAt ? e.completedAt.toISOString().slice(0, 19).replace("T", " ") : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="ui-card p-4">
        <h2 className="font-medium">Included automated runs</h2>
        {versionRuns.length === 0 ? <p className="mt-3 text-sm text-muted">No automated runs included.</p> : (
          <div className="mt-3 overflow-x-auto">
            <table className="ui-table">
              <thead className="text-muted"><tr><th className="py-2 pr-4">Run</th><th className="py-2 pr-4">Status</th><th className="py-2 pr-4">Command</th><th className="py-2">Finished</th></tr></thead>
              <tbody>
                {versionRuns.map((r) => (
                  <tr key={r.id} className="border-t">
                    <td className="py-2 pr-4"><Link href={`/runs/${r.id}`} className="underline">#{r.id} {r.name}</Link></td>
                    <td className="py-2 pr-4"><StatusBadge value={r.status} /></td>
                    <td className="py-2 pr-4 text-muted">{r.commandLabel || "—"}</td>
                    <td className="py-2 text-muted">{r.finishedAt ? r.finishedAt.toISOString().slice(0, 19).replace("T", " ") : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="ui-card p-4">
        <h2 className="font-medium">Review history</h2>
        {reviews.length === 0 ? <p className="mt-3 text-sm text-muted">No reviews yet.</p> : (
          <ul className="mt-3 space-y-3">
            {reviews.map((rv) => (
              <li key={rv.id} className="border-t pt-3 text-sm">
                <div className="font-medium"><StatusBadge value={rv.decision} /> <span className="font-normal text-muted">by {rv.reviewerName} on v{versions.find((v) => v.id === rv.reportVersionId)?.versionNumber ?? rv.reportVersionId} · {rv.createdAt.toISOString().slice(0, 19).replace("T", " ")}</span></div>
                {rv.comment && <p className="mt-1 whitespace-pre-wrap text-ink">{rv.comment}</p>}
              </li>
            ))}
          </ul>
        )}

        {canReview && selectedVersion && (
          <div className="mt-4 border-t pt-4">
            <h3 className="text-sm font-medium">Admin review (latest submitted version)</h3>
            <ActionForm action={reviewReportAction} submitLabel="Submit review" className="mt-3 space-y-3">
              <input type="hidden" name="reportId" value={report.id} />
              <input type="hidden" name="versionId" value={selectedVersion.id} />
              <div className="max-w-xs"><SelectField name="decision" label="Decision" required defaultValue="APPROVED" options={[{value:"APPROVED",label:"Approve"},{value:"CHANGES_REQUESTED",label:"Request changes"}]} /></div>
              <TextAreaField id="review-comment" name="comment" label="Comment (required for changes requested)" rows={3} maxLength={10000} />
            </ActionForm>
          </div>
        )}
      </section>

      <section className="ui-card p-4">
        <h2 className="font-medium">Comments</h2>
        {comments.length === 0 ? <p className="mt-3 text-sm text-muted">No comments yet.</p> : (
          <ul className="mt-3 space-y-3">
            {comments.map((c) => (
              <li key={c.id} className="border-t pt-3 text-sm">
                <div className="text-muted">{c.authorName} · {c.createdAt.toISOString().slice(0, 19).replace("T", " ")}{c.reportVersionId ? ` · v${versions.find((v) => v.id === c.reportVersionId)?.versionNumber ?? c.reportVersionId}` : ""}</div>
                <p className="mt-1 whitespace-pre-wrap">{c.body}</p>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 border-t pt-4">
          <ActionForm action={addReportCommentAction} submitLabel="Add comment" className="space-y-3">
            <input type="hidden" name="reportId" value={report.id} />
            <input type="hidden" name="versionId" value={selectedVersion?.id ?? ""} />
            <TextAreaField id="report-comment-body" name="body" label="New comment" rows={3} maxLength={10000} required />
          </ActionForm>
        </div>
      </section>

      {canResubmit && selectedVersion && (
        <section className="ui-card p-4">
          <h2 className="font-medium">Edit / resubmit (creates a new version)</h2>
          <p className="mt-1 text-sm text-muted">The previous version remains in history. Submitting creates a new immutable version for review.</p>
          <ReportForm action={resubmitReportAction} className="mt-3 space-y-4" submitLabel="Resubmit report">
            <input type="hidden" name="reportId" value={report.id} />
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2"><TextField id="resubmit-title" name="title" label="Title" required maxLength={200} defaultValue={selectedVersion.title} /></div>
              <TextField id="resubmit-env" name="environmentName" label="Environment" maxLength={120} defaultValue={selectedVersion.environmentName} />
              <TextField id="resubmit-build" name="buildVersion" label="Build / version" maxLength={120} defaultValue={selectedVersion.buildVersion} />
              <TextField id="resubmit-date" name="testingDate" type="date" label="Testing date" defaultValue={selectedVersion.testingDate ?? ""} />
              <SelectField name="sourceScope" label="Source scope" defaultValue={selectedVersion.sourceScope} options={[{value:"MANUAL",label:"Manual"},{value:"AUTOMATED",label:"Automated"},{value:"BOTH",label:"Both"}]} />
            </div>
            <TextAreaField id="resubmit-summary" name="summary" label="Summary" rows={4} maxLength={10000} defaultValue={selectedVersion.summary} />
            <TextAreaField id="resubmit-issues" name="issues" label="Issues" rows={3} maxLength={10000} defaultValue={selectedVersion.issues} />
            <TextAreaField id="resubmit-observations" name="observations" label="Observations" rows={3} maxLength={10000} defaultValue={selectedVersion.observations} />
            <TextAreaField id="resubmit-recommendation" name="recommendation" label="Recommendation" rows={2} maxLength={5000} defaultValue={selectedVersion.recommendation} />

            <div>
              <h3 className="text-sm font-medium">Manual executions (select for this version)</h3>
              {eligibleExecutions.length === 0 ? <p className="mt-2 text-sm text-muted">No eligible final manual executions found.</p> : (
                <div className="mt-2 max-h-64 overflow-auto rounded border">
                  <table className="ui-table">
                    <thead className="bg-soft text-muted"><tr><th className="px-3 py-2">Include</th><th className="px-3 py-2">Case</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Completed</th></tr></thead>
                    <tbody>
                      {eligibleExecutions.map((e) => (
                        <tr key={e.id} className="border-t">
                          <td className="px-3 py-2"><input type="checkbox" name="manualExecutionIds" value={e.id} defaultChecked={selectedManualIds.has(e.id)} /></td>
                          <td className="px-3 py-2">#{e.testCaseId} {e.caseTitle}</td>
                          <td className="px-3 py-2"><StatusBadge value={e.status} /></td>
                          <td className="px-3 py-2 text-muted">{e.completedAt ? e.completedAt.toISOString().slice(0, 19).replace("T", " ") : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div>
              <h3 className="text-sm font-medium">Automated runs (select for this version)</h3>
              {eligibleRuns.length === 0 ? <p className="mt-2 text-sm text-muted">No runs found.</p> : (
                <div className="mt-2 max-h-64 overflow-auto rounded border">
                  <table className="ui-table">
                    <thead className="bg-soft text-muted"><tr><th className="px-3 py-2">Include</th><th className="px-3 py-2">Run</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Command</th></tr></thead>
                    <tbody>
                      {eligibleRuns.map((r) => (
                        <tr key={r.id} className="border-t">
                          <td className="px-3 py-2"><input type="checkbox" name="runIds" value={r.id} defaultChecked={selectedRunIds.has(r.id)} /></td>
                          <td className="px-3 py-2">#{r.id} {r.name}</td>
                          <td className="px-3 py-2"><StatusBadge value={r.status} /></td>
                          <td className="px-3 py-2 text-muted">{r.commandLabel || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </ReportForm>
        </section>
      )}
    </main>
  );
}

export default function ReportDetailPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ReportDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
