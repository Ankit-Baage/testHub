import Link from "next/link";
import { Suspense } from "react";
import { PageSkeleton } from "../../../../components/ui/PageSkeleton";
import { requireUser } from "../../../../lib/auth/session";
import { listProjectsForUser, listModulesForUser } from "../../../../lib/data/projects";
import { listEligibleManualExecutions, listEligibleRuns } from "../../../../lib/data/reports";
import { ReportForm } from "../../../../components/ui/ReportForm";
import { StatusBadge } from "../../../../components/ui/StatusBadge";
import { SelectField } from "../../../../components/ui/SelectField";
import { TextAreaField } from "../../../../components/ui/TextAreaField";
import { TextField } from "../../../../components/ui/TextField";
import { createReportAction } from "../../../../features/reports/actions";

export const metadata = { title: "New report — TestHub" };

type Props = { searchParams: Promise<{ projectId?: string; moduleId?: string }> };

async function NewReportContent({ searchParams }: Props) {
  const user = await requireUser();
  const sp = await searchParams;
  const projects = await listProjectsForUser(user);
  const projectId = sp.projectId && /^\d+$/.test(sp.projectId) ? Number(sp.projectId) : undefined;
  const selectedProject = projectId ? projects.find((p) => p.id === projectId) ?? null : null;
  const modules = selectedProject ? await listModulesForUser(user, selectedProject.id) : [];
  const moduleId = sp.moduleId && /^\d+$/.test(sp.moduleId) ? Number(sp.moduleId) : undefined;
  const selectedModule = moduleId ? modules.find((m) => m.id === moduleId) ?? null : null;

  const [executions, runs] = selectedProject
    ? await Promise.all([
        listEligibleManualExecutions(user, selectedProject.id, selectedModule?.id ?? null),
        listEligibleRuns(user, selectedProject.id),
      ])
    : [[], []];

  return (
    <main className="space-y-6">
      <div>
        <p className="text-sm text-muted"><Link href="/reports" className="underline">Reports</Link> / New</p>
        <h1 className="mt-1 ui-title">Create report</h1>
        <p className="mt-1 text-sm text-muted">Compile a report from recorded manual results and selected automated runs. Totals are calculated from selected final manual executions.</p>
      </div>

      <section className="ui-card p-4">
        <h2 className="font-medium">1. Select scope</h2>
        <form className="mt-3 grid gap-3 sm:grid-cols-3" method="get">
          <SelectField name="projectId" label="Project" defaultValue={selectedProject ? String(selectedProject.id) : ""} required options={[{value:"",label:"Select project"}, ...projects.map((p) => ({ value: String(p.id), label: p.name }))]} />
          <SelectField name="moduleId" label="Module (optional)" defaultValue={selectedModule ? String(selectedModule.id) : ""} options={[{value:"",label:"All modules"}, ...modules.map((m) => ({ value: String(m.id), label: `${m.name} (${m.code})` }))]} />
          <div className="flex items-end">
            <button type="submit" className="ui-btn-secondary">Load data</button>
          </div>
        </form>
        {!selectedProject && <p className="mt-3 text-sm text-muted">Choose a project and click Load data to see eligible executions and runs.</p>}
      </section>

      {selectedProject && (
        <section className="ui-card p-4">
          <h2 className="font-medium">2. Report details</h2>
          <ReportForm action={createReportAction} className="mt-3 space-y-4">
            <input type="hidden" name="projectId" value={selectedProject.id} />
            <input type="hidden" name="moduleId" value={selectedModule?.id ?? ""} />
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2"><TextField id="report-title" name="title" label="Title" required maxLength={200} placeholder={`${selectedProject.name} test report`} /></div>
              <TextField id="report-env" name="environmentName" label="Environment" maxLength={120} />
              <TextField id="report-build" name="buildVersion" label="Build / version" maxLength={120} />
              <TextField id="report-date" name="testingDate" type="date" label="Testing date" />
              <SelectField name="sourceScope" label="Source scope" defaultValue="MANUAL" options={[{value:"MANUAL",label:"Manual"},{value:"AUTOMATED",label:"Automated"},{value:"BOTH",label:"Both"}]} />
            </div>

            <TextAreaField id="report-summary" name="summary" label="Summary" rows={4} maxLength={10000} />
            <TextAreaField id="report-issues" name="issues" label="Issues found" rows={3} maxLength={10000} />
            <TextAreaField id="report-observations" name="observations" label="Observations" rows={3} maxLength={10000} />
            <TextAreaField id="report-recommendation" name="recommendation" label="Recommendation" rows={2} maxLength={5000} />

            <div>
              <h3 className="text-sm font-medium">Manual executions (final, your scope)</h3>
              {executions.length === 0 ? (
                <p className="mt-2 text-sm text-muted">No eligible final manual executions found for this scope.</p>
              ) : (
                <div className="mt-2 max-h-64 overflow-auto rounded border">
                  <table className="ui-table">
                    <thead className="bg-soft text-muted"><tr><th className="px-3 py-2">Include</th><th className="px-3 py-2">Case</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Completed</th></tr></thead>
                    <tbody>
                      {executions.map((e) => (
                        <tr key={e.id} className="border-t">
                          <td className="px-3 py-2"><input type="checkbox" name="manualExecutionIds" value={e.id} /></td>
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
              <h3 className="text-sm font-medium">Automated runs (visible in project)</h3>
              {runs.length === 0 ? (
                <p className="mt-2 text-sm text-muted">No runs found for this project.</p>
              ) : (
                <div className="mt-2 max-h-64 overflow-auto rounded border">
                  <table className="ui-table">
                    <thead className="bg-soft text-muted"><tr><th className="px-3 py-2">Include</th><th className="px-3 py-2">Run</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Command</th></tr></thead>
                    <tbody>
                      {runs.map((r) => (
                        <tr key={r.id} className="border-t">
                          <td className="px-3 py-2"><input type="checkbox" name="runIds" value={r.id} /></td>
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

export default function NewReportPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<PageSkeleton cards={2} />}>
      <NewReportContent searchParams={searchParams} />
    </Suspense>
  );
}
