import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { FileText, FolderKanban, FolderOpenDot, GitBranch, History } from "lucide-react";
import { PageHeader } from "../../../../components/ui/PageHeader";
import { ConnectivityFallback } from "../../../../components/ui/ConnectivityFallback";
import { Collapsible } from "../../../../components/ui/Collapsible";
import { StatusBadge } from "../../../../components/ui/StatusBadge";
import { RecordTable } from "../../../../components/ui/RecordTable";
import { listProjectChangeHistory, type ProjectChangeHistoryRow } from "../../../../lib/data/activity";
import { requireUser } from "../../../../lib/auth/session";
import { isAdmin, isTechLead } from "../../../../config/auth";
import { getProjectById, listModulesForUser } from "../../../../lib/data/projects";
import { listRepoRunsForProject, listRepoRunSteps } from "../../../../lib/data/repo-runs";
import { listRunReportFiles } from "../../../../lib/data/run-reports";
import { formatStatus, moduleAssignmentPhaseLabels, modulePhaseLabels } from "../../../../lib/data/types";
import { ProjectEditModal } from "../../../../modules/tech-lead/projects/ProjectEditModal";
import { ModuleCreateModal } from "../../../../modules/tech-lead/projects/ModuleCreateModal";
import { ProjectModulesTable } from "../../../../modules/tech-lead/projects/ProjectModulesTable";
import { projectSourceHref } from "../../../../lib/projects/source";
import { formatDurationMs } from "../../../../lib/repo-runs/plan";
import { listPublishedTestingReportsForUser, listTestingAssignmentsForUser } from "../../../../lib/data/testing-assignments";
import { TestingReportsPanel } from "../../../../features/testing-assignments/TestingReportsPanel";

export const metadata = { title: "Project — DevCrew" };

type Props = { params: Promise<{ id: string }> };

const historyActionLabels: Record<string, string> = {
  "project.created": "Project created",
  "project.updated": "Project updated",
  "project_assignment.saved": "Project assigned",
  "project_assignment.status_changed": "Project assignment updated",
  "project_assignment.removed": "Project assignment removed",
  "module.created": "Module created",
  "module.updated": "Module updated",
  "module_assignment.saved": "Module assigned",
  "module_assignment.status_changed": "Module assignment updated",
  "module_assignment.removed": "Module assignment removed",
  "testing_assignment.created": "Testing assigned",
  "testing_assignment.started": "Testing started",
  "testing_assignment.submitted": "Testing report submitted",
  "testing_assignment.approved": "Testing approved",
  "testing_assignment.changes_requested": "Changes requested",
};

function historyDetails(entry: ProjectChangeHistoryRow): string {
  const details = entry.details;
  const changes = details.changes;
  if (changes && typeof changes === "object") {
    return Object.entries(changes as Record<string, { from?: unknown; to?: unknown }>).map(([field, change]) => {
      const label = field === "description" ? "Description" : field === "phase" ? "Phase" : field === "status" ? "Status" : field === "name" ? "Name" : field === "code" ? "Code" : field;
      if (field === "description") return `${label} changed`;
      const from = String(change.from ?? "").replaceAll("_", " ");
      const to = String(change.to ?? "").replaceAll("_", " ");
      return `${label}: ${from} → ${to}`;
    }).join(" · ");
  }
  if (entry.action === "project.created") return String(details.code ?? "Project created");
  if (entry.action === "project_assignment.saved") return `${String(details.assigneeName ?? "Team member")} · ${modulePhaseLabels[String(details.phase ?? "")] ?? String(details.phase ?? "")} · ${formatStatus(String(details.status ?? "NOT_STARTED"))}`;
  if (entry.action === "project_assignment.status_changed") return `${String(details.assigneeName ?? "Team member")} · ${formatStatus(String(details.previousStatus ?? ""))} → ${formatStatus(String(details.status ?? ""))}`;
  if (entry.action === "project_assignment.removed") return `${String(details.assigneeName ?? "Team member")} unassigned`;
  if (entry.action === "module.created") {
    return String(details.code ?? "Module created");
  }
  if (entry.action === "module_assignment.saved") {
    const phase = String(details.phase ?? "TESTING");
    return `${String(details.assigneeName ?? "Team member")} · ${moduleAssignmentPhaseLabels[phase as keyof typeof moduleAssignmentPhaseLabels] ?? formatStatus(phase)} · ${formatStatus(String(details.status ?? "NOT_STARTED"))}`;
  }
  if (entry.action === "module_assignment.status_changed") return `${String(details.assigneeName ?? "Team member")} · ${formatStatus(String(details.previousStatus ?? ""))} → ${formatStatus(String(details.status ?? ""))}`;
  if (entry.action === "module_assignment.removed") return `${String(details.assigneeName ?? "Team member")} unassigned`;
  if (entry.action === "testing_assignment.created") {
    const types = Array.isArray(details.testTypes) ? details.testTypes.map((type) => formatStatus(String(type))).join(", ") : "Testing";
    return `${String(details.testerName ?? "Tester")} · ${types} · ${String(details.scope ?? "").toLowerCase()} scope`;
  }
  if (entry.action === "testing_assignment.started") return `${String(details.scope ?? "").toLowerCase()} testing started`;
  if (entry.action === "testing_assignment.submitted") return `Report submitted${details.branch ? ` · ${String(details.branch)}` : ""}`;
  if (entry.action === "testing_assignment.approved") return String(details.note || "Testing work approved");
  if (entry.action === "testing_assignment.changes_requested") return String(details.note ?? "Changes requested");
  return "Details recorded";
}

function historyTime(value: Date): string {
  return value.toISOString().slice(0, 16).replace("T", " ");
}

function ChangeHistoryPanel({ title, rows, moduleNames }: { title: string; rows: ProjectChangeHistoryRow[]; moduleNames?: Map<number, string> }) {
  const tableRows = rows.map((entry) => ({
    id: entry.id,
    module: String(entry.details.moduleName ?? entry.details.name ?? "") || (entry.entityId ? moduleNames?.get(entry.entityId) : "") || "Module",
    when: historyTime(entry.createdAt),
    change: historyActionLabels[entry.action] ?? formatStatus(entry.action),
    details: historyDetails(entry),
    changedBy: entry.actorName,
  }));
  const columns = [
    ...(moduleNames ? [{ key: "module", header: "Module", kind: "text" as const }] : []),
    { key: "when", header: "When", kind: "datetime" as const },
    { key: "change", header: "Change" },
    { key: "details", header: "Details", kind: "muted" as const },
    { key: "changedBy", header: "Changed by" },
  ];
  return <section className="ui-card overflow-hidden">
    <header className="border-b border-line px-4 py-4 sm:px-5">
      <h2 className="text-base font-bold text-ink">{title}</h2>
      <p className="mt-1 text-sm text-muted">A history of changes and assignments on this project.</p>
    </header>
    {rows.length === 0 ? <p className="p-5 text-sm text-muted">No changes recorded yet.</p> : <RecordTable bare caption={title} rows={tableRows} columns={columns} emptyTitle="No changes recorded yet" />}
  </section>;
}

async function ProjectDetailContent({ params }: Props) {
  const { id } = await params;
  const projectId = Number(id);
  if (!Number.isInteger(projectId) || projectId <= 0) notFound();

  const user = await requireUser();
  const admin = isAdmin(user.role);
  const canAssign = isTechLead(user.role);
  const project = await getProjectById(user, projectId);
  if (!project) notFound();

  const [modules, testingAssignments, publishedTestingReports, repoRuns] = await Promise.all([
    listModulesForUser(user, projectId),
    listTestingAssignmentsForUser(user, projectId),
    listPublishedTestingReportsForUser(user.id, projectId),
    listRepoRunsForProject(user, projectId, 20),
  ]);
  const projectHistory = await listProjectChangeHistory(projectId);
  const projectOnlyRuns = repoRuns.filter((run) => run.moduleId === null);
  const repoRunsWithDetails = await Promise.all(
    projectOnlyRuns.map(async (run) => ({
      run,
      steps: await listRepoRunSteps(run.id),
      reportFiles: listRunReportFiles(run),
    })),
  );
  const sourceHref = projectSourceHref(project.sourceType, project.sourceLocation);

  return (
    <main className="space-y-6">
      <PageHeader
        title={<span className="flex flex-wrap items-center gap-2.5">{project.name}<StatusBadge value={project.status} /></span>}
        icon={FolderKanban}
      />

      <section className="ui-card p-5">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
          <div>
            <h2 className="text-base font-bold text-ink">Project info</h2>
            <p className="mt-1 text-sm text-muted">Core details and the source connected to this project.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
          {isTechLead(user.role) && <ProjectEditModal project={{
            id: project.id,
            name: project.name,
            code: project.code,
            status: project.status,
            description: project.description,
            sourceType: project.sourceType,
            sourceLocation: project.sourceLocation,
          }} />}
          </div>
        </header>

        <dl className="grid gap-x-6 gap-y-5 py-5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="min-w-0"><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Project name</dt><dd className="mt-1.5 break-words text-sm font-semibold text-ink">{project.name}</dd></div>
          <div className="min-w-0"><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Project code</dt><dd className="mt-1.5 break-all font-mono text-sm font-medium text-ink">{project.code}</dd></div>
          <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Modules</dt><dd className="mt-1.5 text-sm font-semibold text-ink">{modules.length}</dd></div>
          <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Last edited</dt><dd className="mt-1.5 text-sm font-medium text-ink">{project.updatedAt.toISOString().slice(0, 10)}</dd></div>
          <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Created</dt><dd className="mt-1.5 text-sm font-medium text-ink">{project.createdAt.toISOString().slice(0, 10)}</dd></div>
          <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Source type</dt><dd className="mt-1.5 text-sm font-medium text-ink">{project.sourceType === "GIT" ? <span className="inline-flex items-center gap-1.5"><GitBranch className="h-3.5 w-3.5 text-brand" aria-hidden="true" /> GitHub / Git</span> : project.sourceType === "LOCAL" ? <span className="inline-flex items-center gap-1.5"><FolderOpenDot className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" /> Local folder</span> : "Not configured"}</dd></div>
          <div className="min-w-0 lg:col-span-4"><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Source location</dt><dd className="mt-1.5 break-all text-sm text-ink">{project.sourceLocation ? project.sourceType === "GIT" ? <a href={sourceHref ?? project.sourceLocation} target="_blank" rel="noreferrer noopener" className="font-mono text-brand underline decoration-brand/30 underline-offset-2">{project.sourceLocation}</a> : <span className="font-mono">{project.sourceLocation}</span> : <span className="text-muted">No source location configured.</span>}</dd></div>
          <div className="sm:col-span-2 lg:col-span-5"><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Description</dt><dd className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-ink">{project.description?.trim() || <span className="text-muted">Description is not currently available.</span>}</dd></div>
        </dl>

      </section>

      <section id="modules" className="ui-card overflow-hidden scroll-mt-6">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
          <div>
            <h2 className="text-base font-bold text-ink">Modules</h2>
            <p className="mt-1 text-sm text-muted">Modules and their department work are managed here.</p>
          </div>
          {canAssign && <ModuleCreateModal projectId={project.id} />}
        </header>
          {modules.length === 0 ? (
          <p className="p-5 text-sm text-muted">{admin || canAssign ? "No modules have been added to this project yet." : "No modules assigned to you in this project."}</p>
        ) : <ProjectModulesTable
          modules={modules.map((mod) => {
            return {
              id: mod.id,
              name: mod.name,
              code: mod.code,
              description: mod.description ?? "",
              isActive: mod.isActive,
              createdAt: mod.createdAt.toISOString().slice(0, 10),
            };
          })}
        />}
      </section>

      <TestingReportsPanel
        assignments={testingAssignments.filter((assignment) => assignment.scope === "PROJECT")}
        publishedReports={publishedTestingReports.filter((report) => report.scope === "PROJECT")}
      />

      <ChangeHistoryPanel title="Project Change History" rows={projectHistory} />

      <section className="ui-card p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-medium">Test history</h2>
            <p className="mt-1 text-sm text-muted">
              Real repo/local test runs linked to this project. Open a run for the full step timeline and stored report files.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/repo-runs" className="text-sm underline">All repo runs</Link>
          </div>
        </div>

        {repoRunsWithDetails.length === 0 ? (
          <p className="mt-4 text-sm text-muted">
            No project test history is available yet.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            {repoRunsWithDetails.map(({ run, steps, reportFiles }) => (
              <Collapsible
                key={run.id}
                title={
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-ink">Run #{run.id}</span>
                    <StatusBadge value={run.status} />
                    <StatusBadge value={run.sourceType} label={run.sourceType === "LOCAL" ? "Local" : "Git"} />
                    {run.sourceType === "GIT" && <span className="text-xs text-muted">{run.branch}</span>}
                  </span>
                }
                meta={`${(run.startedAt ?? run.createdAt).toISOString().slice(0, 19).replace("T", " ")} · ${formatDurationMs(run.totalDurationMs)} · ${steps.length} steps`}
                actions={
                  <Link href={`/repo-runs/${run.id}`} className="ui-link text-xs">
                    Open full details →
                  </Link>
                }
              >
                <div>
                  <p className="mb-3 break-all text-xs text-muted">{run.repoUrlDisplay}</p>
                  <div className="grid gap-4 lg:grid-cols-2">
                    <div>
                      <h3 className="text-sm font-medium text-ink">Test steps</h3>
                      {steps.length === 0 ? (
                        <p className="mt-2 text-sm text-muted">No steps recorded.</p>
                      ) : (
                        <ol className="mt-2 space-y-2">
                          {steps.map((step) => (
                            <li key={step.id} className="rounded-lg border border-line bg-surface px-3 py-2 text-sm">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-xs text-muted">{step.stepOrder}.</span>
                                  <span className="font-medium text-ink">{step.label}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <StatusBadge value={step.status} />
                                  <span className="text-xs text-muted">{formatDurationMs(step.durationMs)}</span>
                                </div>
                              </div>
                              {step.summary && <p className="mt-1 text-xs text-muted">{step.summary}</p>}
                              {step.skipReason && <p className="mt-1 text-xs text-amber-700">Skip reason: {step.skipReason}</p>}
                              {step.logText && (
                                <Collapsible title="View step log" className="mt-2">
                                  <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-slate-100">{step.logText}</pre>
                                </Collapsible>
                              )}
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>

                    <div>
                      <h3 className="text-sm font-medium text-ink">Report</h3>
                      <div className="mt-2 rounded-lg border border-line bg-surface px-3 py-3 text-sm">
                        <p className="text-xs text-muted">
                          Generated: <span className="font-medium text-ink">{run.reportGeneratedAt ? run.reportGeneratedAt.toISOString().slice(0, 19).replace("T", " ") : "Not generated"}</span>
                        </p>
                        <p className="mt-1 text-xs text-muted">
                          Tests: {run.testsTotal === null ? "Not available" : `${run.testsPassed ?? 0} passed / ${run.testsFailed ?? 0} failed / ${run.testsSkipped ?? 0} skipped (${run.testsTotal} total)`}
                        </p>
                        {run.errorSummary && <p className="mt-2 text-xs text-red-700">{run.errorSummary}</p>}
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Link href={`/repo-runs/${run.id}`} className="ui-btn-secondary px-3 py-1.5 text-xs no-underline">
                            <History className="h-3.5 w-3.5" aria-hidden="true" />
                            Full run detail
                          </Link>
                          {run.reportDir && (
                            <a href={`/api/repo-runs/${run.id}/report?file=${encodeURIComponent("report.md")}`} className="ui-btn-secondary px-3 py-1.5 text-xs no-underline">
                              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                              report.md
                            </a>
                          )}
                        </div>
                        {reportFiles.length > 0 && (
                          <div className="mt-3">
                            <p className="text-xs font-medium text-ink">Report files</p>
                            <ul className="mt-2 space-y-1">
                              {reportFiles.map((file) => (
                                <li key={file.relativePath} className="flex items-center justify-between gap-2 text-xs">
                                  <a
                                    href={`/api/repo-runs/${run.id}/report?file=${encodeURIComponent(file.relativePath)}`}
                                    className="truncate text-brand underline"
                                  >
                                    {file.relativePath}
                                  </a>
                                  <span className="shrink-0 text-muted">{file.sizeBytes} B</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </Collapsible>
            ))}
          </div>
        )}
      </section>

    </main>
  );
}

export default function ProjectDetailPage({ params }: Props) {
  return (
    <Suspense fallback={<ConnectivityFallback variant="page" cards={3} />}>
      <ProjectDetailContent params={params} />
    </Suspense>
  );
}
