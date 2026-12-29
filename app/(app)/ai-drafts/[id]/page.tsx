import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ConnectivityFallback } from "../../../../components/ui/ConnectivityFallback";
import { StatusBadge } from "../../../../components/ui/StatusBadge";
import { Collapsible } from "../../../../components/ui/Collapsible";
import { isAdmin } from "../../../../config/auth";
import { requireUser } from "../../../../lib/auth/session";
import { getAiDraftByIdForUser, listAiDraftEventsForUser } from "../../../../lib/data/ai-drafts";
import { listModulesForUser } from "../../../../lib/data/projects";
import { ActionForm } from "../../../../components/ui/ActionForm";
import { SelectField } from "../../../../components/ui/SelectField";
import { TextAreaField } from "../../../../components/ui/TextAreaField";
import { TextField } from "../../../../components/ui/TextField";
import {
  approveAiDraftAction,
  rejectAiDraftAction,
  updateAiDraftAction,
} from "../../../../features/ai-drafts/actions";

export const metadata = { title: "AI draft â€” DevCrew" };

type Props = { params: Promise<{ id: string }> };

function formatDate(value: Date | null): string {
  return value ? value.toISOString().slice(0, 19).replace("T", " ") : "â€”";
}

async function AiDraftDetailContent({ params }: Props) {
  const { id: raw } = await params;
  if (!/^\d+$/.test(raw)) notFound();
  const id = Number(raw);

  const user = await requireUser();
  const draft = await getAiDraftByIdForUser(user, id);
  if (!draft) notFound();

  const [events, modules] = await Promise.all([
    listAiDraftEventsForUser(user, id),
    listModulesForUser(user, draft.projectId),
  ]);
  const admin = isAdmin(user.role);
  const pending = draft.status === "GENERATED" || draft.status === "EDITED";
  const canEdit = pending && (admin || draft.createdBy === user.id);

  return (
    <main className="space-y-6">
      <div>
        <p className="text-sm text-muted">
          <Link href="/ai-drafts" className="underline">AI drafts</Link> /{" "}
          <Link href={`/projects/${draft.projectId}`} className="underline">{draft.projectName}</Link> / #{draft.id}
        </p>
        <h1 className="mt-1 ui-title">{draft.title}</h1>
        <p className="mt-1 text-sm text-muted">
          Status: <StatusBadge value={draft.status} /> Â· Model: {draft.model || "â€”"} Â·
          Created by {draft.createdByName || draft.createdBy} Â· No test was executed.
        </p>
        {draft.approvedTestCaseId && (
          <p className="mt-2 text-sm">
            <Link href={`/test-cases/${draft.approvedTestCaseId}`} className="underline">
              Open approved test case #{draft.approvedTestCaseId}
            </Link>
          </p>
        )}
      </div>

      <section className="ui-card ui-card-info p-4">
        <h2 className="font-medium text-blue-900">Verified facts from Task Management Center (snapshot)</h2>
        <p className="mt-1 text-xs text-blue-800">
          These values were read from the database when the draft was generated. They are not AI claims.
        </p>
        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-muted">Project</dt><dd>{draft.verifiedContext.project.name} ({draft.verifiedContext.project.code})</dd></div>
          <div><dt className="text-muted">Snapshot time (UTC)</dt><dd>{draft.verifiedContext.generatedAt || "â€”"}</dd></div>
          <div className="sm:col-span-2"><dt className="text-muted">Project description</dt><dd className="whitespace-pre-wrap">{draft.verifiedContext.project.description || "â€”"}</dd></div>
        </dl>
        <div className="mt-3">
          <h3 className="text-sm font-medium">Modules in project</h3>
          <p className="mt-1 text-sm text-ink">
            {draft.verifiedContext.modules.length === 0
              ? "â€”"
              : draft.verifiedContext.modules.map((m) => `${m.name} (${m.code})`).join(", ")}
          </p>
        </div>
        <div className="mt-3">
          <h3 className="text-sm font-medium">Existing active test cases ({draft.verifiedContext.existingCases.length})</h3>
          {draft.verifiedContext.existingCases.length === 0 ? (
            <p className="mt-1 text-sm text-ink">None.</p>
          ) : (
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-ink">
              {draft.verifiedContext.existingCases.map((item) => (
                <li key={item.id}>
                  <Link href={`/test-cases/${item.id}`} className="underline">{item.title}</Link> Â· {item.moduleName} Â· {item.priority} Â· <StatusBadge value={item.status} /> Â· {item.steps.length} step(s)
                </li>
              ))}
            </ul>
          )}
          {draft.verifiedContext.truncated && (
            <p className="mt-2 text-xs text-blue-800">Context was truncated to stay within the local model&apos;s prompt budget.</p>
          )}
        </div>
      </section>

      <section className="ui-card ui-card-warning p-4">
        <h2 className="font-medium text-amber-900">AI suggestions (unverified)</h2>
        <p className="mt-1 text-sm text-amber-900">
          The fields below are AI suggestions or human edits. They are not approved and must be reviewed.
        </p>
        <p className="mt-2 text-sm">
          <span className="font-medium">Human request:</span> {draft.focus || "No extra focus provided."}
        </p>
        <Collapsible title="Original model output" className="mt-3 text-sm">
          <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-white p-3 font-mono text-xs">
            {JSON.stringify(draft.aiSuggestions, null, 2)}
          </pre>
        </Collapsible>
      </section>

      {canEdit && (
        <section className="ui-card p-4">
          <h2 className="font-medium">Edit draft before approval</h2>
          <ActionForm action={updateAiDraftAction} submitLabel="Save draft edits" className="mt-4 space-y-3">
            <input type="hidden" name="draftId" value={draft.id} />
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField name="moduleId" label="Module" defaultValue={String(draft.moduleId ?? "")} required options={modules.map((m) => ({ value: String(m.id), label: `${m.name} (${m.code})` }))} />
              <TextField id="draft-title" name="title" label="Title" required maxLength={200} defaultValue={draft.title} />
            </div>
            <TextAreaField id="draft-description" name="description" label="Description" maxLength={5000} rows={3} defaultValue={draft.description} />
            <TextAreaField id="draft-preconditions" name="preconditions" label="Preconditions" maxLength={5000} rows={2} defaultValue={draft.preconditions} />
            <TextAreaField id="draft-expectedResult" name="expectedResult" label="Expected result" maxLength={5000} rows={2} defaultValue={draft.expectedResult} />
            <div className="grid gap-3 sm:grid-cols-3">
              <SelectField name="testType" label="Type" defaultValue={draft.testType} options={["MANUAL","AUTOMATED"].map((v) => ({ value: v, label: v }))} />
              <SelectField name="priority" label="Priority" defaultValue={draft.priority} options={["LOW","MEDIUM","HIGH","CRITICAL"].map((v) => ({ value: v, label: v }))} />
              <SelectField name="severity" label="Severity" defaultValue={draft.severity} options={["LOW","MEDIUM","HIGH","CRITICAL"].map((v) => ({ value: v, label: v }))} />
            </div>
            <div className="space-y-2">
              <p className="text-sm font-semibold text-ink">Steps</p>
              {[...draft.steps, ...Array.from({ length: Math.max(0, 6 - draft.steps.length) }, () => ({ action: "", expectedResult: "" }))].map((step, index) => (
                <div key={index} className="grid gap-2 sm:grid-cols-2">
                  <TextField id={`step-action-${index}`} name="stepAction" label={`Step ${index + 1} action`} defaultValue={step.action} placeholder="Action" />
                  <TextField id={`step-expected-${index}`} name="stepExpected" label={`Step ${index + 1} expected result`} defaultValue={step.expectedResult} placeholder="Expected result" />
                </div>
              ))}
            </div>
          </ActionForm>
        </section>
      )}

      {admin && pending && (
        <section className="ui-card p-4">
          <h2 className="font-medium">Human review</h2>
          <p className="mt-1 text-sm text-muted">
            Approval creates a new test case only. It never changes an existing case and never runs a test.
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <ActionForm action={approveAiDraftAction} submitLabel="Approve and create test case" className="flex items-center gap-2">
              <input type="hidden" name="draftId" value={draft.id} />
            </ActionForm>
            <ActionForm action={rejectAiDraftAction} submitLabel="Reject draft" className="flex items-end gap-2">
              <input type="hidden" name="draftId" value={draft.id} />
              <TextField id="reject-note" name="note" label="Reason (optional)" maxLength={500} placeholder="Why is this draft being rejected?" containerClassName="min-w-[260px]" />
            </ActionForm>
          </div>
        </section>
      )}

      <section className="ui-card p-4">
        <h2 className="font-medium">Audit trail</h2>
        {events.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No events recorded.</p>
        ) : (
          <ol className="mt-3 space-y-2 text-sm">
            {events.map((event) => (
              <li key={event.id} className="border-l-2 pl-3">
                <span className="font-medium">{event.action}</span> by {event.actorName || event.actorId} Â· {formatDate(event.createdAt)}
                {Object.keys(event.details).length > 0 && (
                  <span className="block text-xs text-muted">{JSON.stringify(event.details)}</span>
                )}
              </li>
            ))}
          </ol>
        )}
        {draft.editedAt && (
          <p className="mt-3 text-xs text-muted">Last edited {formatDate(draft.editedAt)}.</p>
        )}
        {draft.reviewedAt && (
          <p className="mt-1 text-xs text-muted">
            Reviewed {formatDate(draft.reviewedAt)}{draft.reviewNote ? ` â€” ${draft.reviewNote}` : ""}.
          </p>
        )}
      </section>
    </main>
  );
}

export default function AiDraftDetailPage({ params }: Props) {
  return (
    <Suspense fallback={<ConnectivityFallback variant="page" cards={2} />}>
      <AiDraftDetailContent params={params} />
    </Suspense>
  );
}

