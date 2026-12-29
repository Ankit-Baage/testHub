import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ListChecks } from "lucide-react";
import { PageHeader } from "../../../../components/ui/PageHeader";
import { PageSkeleton } from "../../../../components/ui/PageSkeleton";
import { StatusBadge } from "../../../../components/ui/StatusBadge";
import { requireUser } from "../../../../lib/auth/session";
import { isTechLead } from "../../../../config/auth";
import { getTestCaseById, getTestSteps } from "../../../../lib/data/test-cases";
import { listModulesForUser } from "../../../../lib/data/projects";
import { listManualExecutionsForCase, getManualExecutionArtifacts } from "../../../../lib/data/manual-executions";
import { ActionForm } from "../../../../components/ui/ActionForm";
import { SelectField } from "../../../../components/ui/SelectField";
import { TextAreaField } from "../../../../components/ui/TextAreaField";
import { TextField } from "../../../../components/ui/TextField";
import { updateTestCaseAction, saveManualExecutionAction, setTestCasePublishedAction } from "../../../../features/test-cases/actions";

export const metadata = { title: "Test Case — DevCrew" };

type Props = { params: Promise<{ id: string }> };

async function TestCaseDetailContent({ params }: Props) {
  const { id } = await params;
  const caseId = Number(id);
  if (!Number.isInteger(caseId) || caseId <= 0) notFound();

  const user = await requireUser();
  const techLead = isTechLead(user.role);
  const testCase = await getTestCaseById(user, caseId);
  if (!testCase) notFound();

  const [steps, modules, executions] = await Promise.all([
    getTestSteps(caseId),
    listModulesForUser(user, testCase.projectId),
    listManualExecutionsForCase(user, caseId),
  ]);

  const executionsWithArtifacts = await Promise.all(
    executions.map(async (execution) => ({
      execution,
      artifacts: await getManualExecutionArtifacts(execution.id),
    })),
  );

  return (
    <main className="space-y-6">
      <PageHeader
        title={testCase.title}
        description={
          <>
            <Link href="/test-cases" className="ui-link">Test cases</Link> /{" "}
            <Link href={`/projects/${testCase.projectId}`} className="ui-link">{testCase.projectName}</Link> / {testCase.moduleName}
            <br />
            {testCase.testType} · {testCase.priority} priority · {testCase.severity} severity
            <span className="ml-2 inline-flex align-middle"><StatusBadge value={testCase.status} /></span>
          </>
        }
        icon={ListChecks}
      />

      <section className="ui-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="font-medium">Organization publication</h2>
          <p className="mt-1 text-sm text-muted">{testCase.isPublished ? "Published for organization-wide use." : "Visible as team work; a Tech Lead can publish it as an official shared test."}</p>
        </div>
        {techLead && <ActionForm action={setTestCasePublishedAction} submitLabel={testCase.isPublished ? "Unpublish test" : "Publish test"} className="flex items-center gap-2">
          <input type="hidden" name="caseId" value={testCase.id} />
          <input type="hidden" name="published" value={String(!testCase.isPublished)} />
        </ActionForm>}
      </section>

      <section className="ui-card p-4">
        <h2 className="font-medium">Case details</h2>
        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-muted">Description</dt><dd className="whitespace-pre-wrap">{testCase.description || "—"}</dd></div>
          <div><dt className="text-muted">Preconditions</dt><dd className="whitespace-pre-wrap">{testCase.preconditions || "—"}</dd></div>
          <div className="sm:col-span-2"><dt className="text-muted">Expected result</dt><dd className="whitespace-pre-wrap">{testCase.expectedResult || "—"}</dd></div>
        </dl>
        <div className="mt-4">
          <h3 className="text-sm font-medium">Steps</h3>
          {steps.length === 0 ? (
            <p className="mt-2 text-sm text-muted">No steps defined.</p>
          ) : (
            <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm">
              {steps.map((step) => (
                <li key={step.stepOrder}>
                  <div className="font-medium">{step.action}</div>
                  {step.expectedResult && <div className="text-muted">Expected: {step.expectedResult}</div>}
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>

      <section className="ui-card p-4">
        <h2 className="font-medium">Edit test case</h2>
        <ActionForm action={updateTestCaseAction} submitLabel="Save test case" className="mt-4 space-y-3">
          <input type="hidden" name="caseId" value={testCase.id} />
          <input type="hidden" name="projectId" value={testCase.projectId} />
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField
              name="moduleId"
              label="Module"
              defaultValue={String(testCase.moduleId)}
              options={modules.map((m) => ({ value: String(m.id), label: `${m.name} (${m.code})` }))}
            />
            <TextField
              id="tc-title"
              name="title"
              label="Title"
              required
              maxLength={200}
              defaultValue={testCase.title}
            />
          </div>
          <TextAreaField id="tc-description" name="description" label="Description" maxLength={5000} rows={3} defaultValue={testCase.description} />
          <TextAreaField id="tc-preconditions" name="preconditions" label="Preconditions" maxLength={5000} rows={2} defaultValue={testCase.preconditions} />
          <TextAreaField id="tc-expectedResult" name="expectedResult" label="Expected result" maxLength={5000} rows={2} defaultValue={testCase.expectedResult} />
          <div className="grid gap-3 sm:grid-cols-4">
            <SelectField
              name="testType"
              label="Type"
              defaultValue={testCase.testType}
              options={[
                { value: "MANUAL", label: "Manual" },
                { value: "AUTOMATED", label: "Automated" },
              ]}
            />
            <SelectField
              name="priority"
              label="Priority"
              defaultValue={testCase.priority}
              options={["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((v) => ({ value: v, label: v }))}
            />
            <SelectField
              name="severity"
              label="Severity"
              defaultValue={testCase.severity}
              options={["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((v) => ({ value: v, label: v }))}
            />
            <SelectField
              name="status"
              label="Status"
              defaultValue={testCase.status}
              options={["DRAFT", "ACTIVE", "ARCHIVED"].map((v) => ({ value: v, label: v }))}
            />
          </div>
          <div className="space-y-2">
            <p className="text-sm font-semibold text-ink">Steps (leave blank rows to ignore)</p>
            {[0,1,2,3,4].map((i) => {
              const step = steps[i];
              return (
                <div key={i} className="grid gap-2 sm:grid-cols-2">
                  <input name="stepAction" defaultValue={step?.action ?? ""} placeholder={`Step ${i + 1} action`} className="ui-input w-full text-sm" />
                  <input name="stepExpected" defaultValue={step?.expectedResult ?? ""} placeholder={`Step ${i + 1} expected result`} className="ui-input w-full text-sm" />
                </div>
              );
            })}
          </div>
        </ActionForm>
      </section>

      <section className="ui-card p-4">
        <h2 className="font-medium">Record manual execution</h2>
        <p className="mt-1 text-sm text-muted">
          Manual executions are saved as your own records. Drafts can be updated; finalized results are kept in history.
        </p>
        <ActionForm action={saveManualExecutionAction} submitLabel="Save execution" className="mt-4 space-y-3">
          <input type="hidden" name="caseId" value={testCase.id} />
          <TextField
            id="executionId"
            name="executionId"
            label="Existing draft execution ID (optional)"
            placeholder="Leave blank to create a new execution"
            hint="Use this only when updating one of your existing draft executions."
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField
              name="status"
              label="Status"
              defaultValue="DRAFT"
              options={[
                { value: "DRAFT", label: "Draft" },
                { value: "PASS", label: "Pass" },
                { value: "FAIL", label: "Fail" },
                { value: "BLOCKED", label: "Blocked" },
                { value: "SKIPPED", label: "Skipped" },
              ]}
            />
            <SelectField
              name="isFinal"
              label="Finalize?"
              defaultValue="false"
              options={[
                { value: "false", label: "Save as draft" },
                { value: "true", label: "Finalize result" },
              ]}
              hint="Finalized results are kept in history."
            />
          </div>
          <TextAreaField
            id="expectedResult"
            name="expectedResult"
            label="Expected result"
            rows={2}
            maxLength={5000}
            defaultValue={testCase.expectedResult}
          />
          <TextAreaField
            id="actualResult"
            name="actualResult"
            label="Actual result"
            rows={3}
            maxLength={5000}
            placeholder="What actually happened?"
          />
          <TextAreaField
            id="comments"
            name="comments"
            label="Comments"
            rows={2}
            maxLength={5000}
            placeholder="Optional notes or context"
          />
          <div>
            <span className="ui-label">Evidence (images, pdf, text/log/json/csv; max 5MB each)</span>
            <input type="file" name="evidence" multiple className="ui-input block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-brand-soft file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-brand hover:file:bg-brand/15" />
            <p className="mt-1.5 text-xs text-muted">Attach real evidence files. Nothing is invented or auto-passed.</p>
          </div>
        </ActionForm>
      </section>

      <section className="ui-card p-4">
        <h2 className="font-medium">Execution history</h2>
        {executionsWithArtifacts.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No manual executions recorded yet.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {executionsWithArtifacts.map(({ execution, artifacts }) => (
              <div key={execution.id} className="ui-card ui-card-soft p-3 text-sm">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="font-semibold text-ink">#{execution.id}</span>
                  <StatusBadge value={execution.status} />
                  <StatusBadge value={execution.isFinal ? "FINAL" : "DRAFT"} />
                  <span className="text-muted">By {execution.testerName}</span>
                  <span className="text-muted">{execution.createdAt.toISOString().slice(0, 19).replace("T", " ")}</span>
                </div>
                {execution.actualResult && <p className="mt-2 whitespace-pre-wrap"><span className="text-muted">Actual:</span> {execution.actualResult}</p>}
                {execution.comments && <p className="mt-1 whitespace-pre-wrap"><span className="text-muted">Comments:</span> {execution.comments}</p>}
                {artifacts.length > 0 && (
                  <div className="mt-2">
                    <span className="text-muted">Evidence:</span>
                    <ul className="mt-1 list-disc pl-5">
                      {artifacts.map((a) => (
                        <li key={a.id}>
                          <a className="underline" href={`/api/artifacts/${a.id}`}>{a.originalName}</a>
                          <span className="text-muted"> ({a.mimeType}, {a.sizeBytes} bytes)</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

export default function TestCaseDetailPage({ params }: Props) {
  return (
    <Suspense fallback={<PageSkeleton cards={2} />}>
      <TestCaseDetailContent params={params} />
    </Suspense>
  );
}
