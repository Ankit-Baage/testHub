import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { FileText, FolderKanban, FolderOpenDot, GitBranch, History } from "lucide-react";
import { PageHeader } from "../../../../components/ui/PageHeader";
import { ConnectivityFallback } from "../../../../components/ui/ConnectivityFallback";
import { Collapsible } from "../../../../components/ui/Collapsible";
import { StatusBadge } from "../../../../components/ui/StatusBadge";
import { listModuleChangeHistory, listProjectChangeHistory, type ProjectChangeHistoryRow } from "../../../../lib/data/activity";
import { requireUser } from "../../../../lib/auth/session";
import { isAdmin, isTechLead, roles } from "../../../../config/auth";
import { getProjectById, listModulesForUser } from "../../../../lib/data/projects";
import { listProjectAssignmentsForProject, listModuleAssignmentsForProject, listModuleAssignmentsForUser } from "../../../../lib/data/assignments";
import { listAssignableTeamMembers } from "../../../../lib/data/team";
import { listRepoRunsForProject, listRepoRunSteps } from "../../../../lib/data/repo-runs";
import { listRunReportFiles } from "../../../../lib/data/run-reports";
import { formatStatus, moduleAssignmentPhaseLabels, modulePhaseLabels, projectPhaseLabels } from "../../../../lib/data/types";
import { ActionForm } from "../../../../components/ui/ActionForm";
import { RepoCloneButton } from "../../../../components/ui/RepoCloneButton";
import { ProjectEditModal } from "../../../../modules/lead/projects/ProjectEditModal";
import { ModuleCreateModal } from "../../../../modules/lead/projects/ModuleCreateModal";
import { ModuleEditModal } from "../../../../modules/lead/projects/ModuleEditModal";
import { ModuleAssignModal } from "../../../../modules/lead/projects/ModuleAssignModal";
import { projectSourceHref } from "../../../../lib/projects/source";
import { formatDurationMs } from "../../../../lib/repo-runs/plan";
import { startRepoRunAction } from "../../../../features/repo-runs/actions";
import { PrepareQaBranchButton } from "../../../../features/repo-runs/PrepareQaBranchButton";
import { listPublishedTestingReportsForUser, listTestingAssignmentsForUser } from "../../../../lib/data/testing-assignments";
import { TestingReportsPanel } from "../../../../features/testing-assignments/TestingReportsPanel";
import { TestingAssignmentCreateModal } from "../../../../features/testing-assignments/TestingAssignmentCreateModal";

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
  if (entry.action === "project.created") return `${String(details.code ?? "")} · ${modulePhaseLabels[String(details.phase ?? "PLANNING")] ?? String(details.phase ?? "Planning")}`;
  if (entry.action === "project_assignment.saved") return `${String(details.assigneeName ?? "Team member")} · ${modulePhaseLabels[String(details.phase ?? "")] ?? String(details.phase ?? "")} · ${formatStatus(String(details.status ?? "NOT_STARTED"))}`;
  if (entry.action === "project_assignment.status_changed") return `${String(details.assigneeName ?? "Team member")} · ${formatStatus(String(details.previousStatus ?? ""))} → ${formatStatus(String(details.status ?? ""))}`;
  if (entry.action === "project_assignment.removed") return `${String(details.assigneeName ?? "Team member")} unassigned`;
  if (entry.action === "module.created") return `${String(details.code ?? "")} · ${modulePhaseLabels[String(details.phase ?? "PLANNING")] ?? String(details.phase ?? "Planning")}`;
  if (entry.action === "module_assignment.saved") return `${String(details.assigneeName ?? "Team member")} · ${moduleAssignmentPhaseLabels[String(details.phase ?? "TESTING") as keyof typeof moduleAssignmentPhaseLabels]} · ${formatStatus(String(details.status ?? "NOT_STARTED"))}`;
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
  return <section className="ui-card overflow-hidden">
    <header className="border-b border-line px-4 py-4 sm:px-5">
      <h2 className="text-base font-bold text-ink">{title}</h2>
      <p className="mt-1 text-sm text-muted">A history of changes and assignments on this project.</p>
    </header>
    {rows.length === 0 ? <p className="p-5 text-sm text-muted">No changes recorded yet.</p> : <>
      <div className="hidden overflow-x-auto md:block">
        <table className="ui-table">
          <thead className="text-muted"><tr>{moduleNames && <th className="py-3 pl-4 pr-4 text-left">Module</th>}<th className={`py-3 pr-4 text-left ${moduleNames ? "" : "pl-4"}`}>When</th><th className="py-3 pr-4 text-left">Change</th><th className="py-3 pr-4 text-left">Details</th><th className="py-3 pr-4 text-left">Changed by</th></tr></thead>
          <tbody>{rows.map((entry) => {
            const moduleName = moduleNames && (String(entry.details.moduleName ?? entry.details.name ?? "") || (entry.entityId ? moduleNames.get(entry.entityId) : "") || "Module");
            return <tr key={entry.id} className="border-t align-top">
              {moduleNames && <td className="py-3 pl-4 pr-4 text-sm font-medium text-ink">{moduleName}</td>}
              <td className={`whitespace-nowrap py-3 pr-4 text-xs text-muted ${moduleNames ? "" : "pl-4"}`}>{historyTime(entry.createdAt)}</td>
              <td className="py-3 pr-4 text-sm font-semibold text-ink">{historyActionLabels[entry.action] ?? formatStatus(entry.action)}</td>
              <td className="max-w-sm py-3 pr-4 text-sm text-muted">{historyDetails(entry)}</td>
              <td className="whitespace-nowrap py-3 pr-4 text-sm text-ink">{entry.actorName}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>
      <div className="grid gap-3 p-3 md:hidden">{rows.map((entry) => {
        const moduleName = moduleNames && (String(entry.details.moduleName ?? entry.details.name ?? "") || (entry.entityId ? moduleNames.get(entry.entityId) : "") || "Module");
        return <article key={entry.id} className="rounded-2xl border border-line bg-surface p-4">
          <div className="flex items-start justify-between gap-3"><h3 className="text-sm font-semibold text-ink">{historyActionLabels[entry.action] ?? formatStatus(entry.action)}</h3><time className="shrink-0 text-[11px] text-muted">{historyTime(entry.createdAt)}</time></div>
          {moduleName && <p className="mt-1 text-xs font-medium text-brand">{moduleName}</p>}
          <p className="mt-2 text-sm text-muted">{historyDetails(entry)}</p>
          <p className="mt-3 border-t border-line pt-2 text-xs text-muted">Changed by <span className="font-semibold text-ink">{entry.actorName}</span></p>
        </article>;
      })}</div>
    </>}
  </section>;
}

async function ProjectDetailContent({ params }: Props) {
  const { id } = await params;
  const projectId = Number(id);
  if (!Number.isInteger(projectId) || projectId <= 0) notFound();

  const user = await requireUser();
  const admin = isAdmin(user.role);
  const canAssign = isTechLead(user.role);
  const canViewAssignments = admin || canAssign;
  const project = await getProjectById(user, projectId);
  if (!project) notFound();

  const [modules, projectAssignments, moduleAssignments, teamMembers, testingAssignments, publishedTestingReports, repoRuns] = await Promise.all([
    listModulesForUser(user, projectId),
    canViewAssignments ? listProjectAssignmentsForProject(projectId) : Promise.resolve([]),
    canViewAssignments ? listModuleAssignmentsForProject(projectId) : listModuleAssignmentsForUser(Number(user.id)).then((rows) => rows.filter((row) => row.projectId === projectId)),
    canAssign ? listAssignableTeamMembers(user) : Promise.resolve([]),
    listTestingAssignmentsForUser(user, projectId),
    listPublishedTestingReportsForUser(user.id, projectId),
    listRepoRunsForProject(user, projectId, 20),
  ]);
  const [projectHistory, moduleHistory] = await Promise.all([
    listProjectChangeHistory(projectId),
    listModuleChangeHistory(projectId, modules.map((module) => module.id)),
  ]);
  const repoRunsWithDetails = await Promise.all(
    repoRuns.map(async (run) => ({
      run,
      steps: await listRepoRunSteps(run.id),
      reportFiles: listRunReportFiles(run),
    })),
  );
  const sourceHref = projectSourceHref(project.sourceType, project.sourceLocation);
  const activeProjectAssignments = projectAssignments.filter((a) => a.isActive);
  const activeModuleAssignments = moduleAssignments.filter((a) => a.isActive);
  const assignableMembers = [
    ...teamMembers.map((member) => ({ id: member.id, name: member.name, designation: member.designation, role: member.role })),
    ...(canAssign ? [{ id: user.id, name: user.name ?? "Tech Lead", designation: "Tech Lead", role: "tech_lead" }] : []),
  ];
  const testingMembers = assignableMembers
    .filter((member) => member.role === roles.tester || member.role === roles.techLead)
    .map((member) => ({
      id: member.id,
      name: member.name,
      designation: member.designation,
      isSelf: member.role === roles.techLead && member.id === user.id,
    }));
  const testingAssigneesByModule = new Map<number, string[]>();
  const projectTesters = [...new Set(testingAssignments
    .filter((assignment) => assignment.scope === "PROJECT")
    .map((assignment) => assignment.testerName))];
  for (const assignment of testingAssignments) {
    if (assignment.scope !== "MODULE" || assignment.moduleId === null) continue;
    const assignees = testingAssigneesByModule.get(assignment.moduleId) ?? [];
    if (!assignees.includes(assignment.testerName)) assignees.push(assignment.testerName);
    testingAssigneesByModule.set(assignment.moduleId, assignees);
  }
  const moduleAssignmentSummary = new Map<number, { assignees: string[]; completedAt: Date | null }>();
  for (const mod of modules) {
    const assignments = activeModuleAssignments.filter((assignment) => assignment.moduleId === mod.id);
    const testingAssignments = assignments.filter((assignment) => assignment.phase === "TESTING");
    const completed = mod.phase === "COMPLETE" && testingAssignments.length > 0 && testingAssignments.every((assignment) => assignment.status === "APPROVED");
    const completedAt = completed
      ? testingAssignments.reduce<Date | null>((latest, assignment) => {
          const completedDate = assignment.dueDate ? new Date(`${assignment.dueDate}T00:00:00`) : assignment.updatedAt;
          return !latest || completedDate > latest ? completedDate : latest;
        }, null)
      : null;
    moduleAssignmentSummary.set(mod.id, {
      assignees: [...new Set(assignments.map((assignment) => assignment.assigneeName))],
      completedAt,
    });
  }

  return (
    <main className="space-y-6">
      <PageHeader
        title={project.name}
        description={
          <>
            <Link href="/projects" className="ui-link">Projects</Link> / {project.code}
            <br />
            {project.description || "No description."}
            <span className="ml-2 inline-flex align-middle"><StatusBadge value={project.status} /></span>
          </>
        }
        icon={FolderKanban}
      />

      <section className="ui-card p-5">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
          <div>
            <h2 className="text-base font-bold text-ink">Project info</h2>
            <p className="mt-1 text-sm text-muted">Core details and the source connected to this project.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
          {canAssign && project.sourceType === "GIT" && sourceHref?.includes("github.com") && <PrepareQaBranchButton projectId={project.id} sourceHref={sourceHref} />}
          {canAssign && <TestingAssignmentCreateModal projects={[{ id: project.id, name: project.name, code: project.code }]} modules={modules.map((mod) => ({ id: mod.id, projectId: project.id, name: mod.name, code: mod.code }))} testers={testingMembers} initialProjectId={project.id} triggerLabel={projectTesters.length ? "Test Assigned" : "Assign testing"} />}
          {isTechLead(user.role) && <ProjectEditModal members={assignableMembers} project={{
            id: project.id,
            name: project.name,
            code: project.code,
            status: project.status,
            phase: project.phase,
            assignedMemberIds: activeProjectAssignments.map((assignment) => assignment.assigneeId),
            description: project.description,
            sourceType: project.sourceType,
            sourceLocation: project.sourceLocation,
          }} />}
          </div>
        </header>

        <dl className="grid gap-x-6 gap-y-5 py-5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="min-w-0"><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Project name</dt><dd className="mt-1.5 break-words text-sm font-semibold text-ink">{project.name}</dd></div>
          <div className="min-w-0"><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Project code</dt><dd className="mt-1.5 break-all font-mono text-sm font-medium text-ink">{project.code}</dd></div>
          <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Status</dt><dd className="mt-2"><StatusBadge value={project.status} /></dd></div>
          <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Project phase</dt><dd className="mt-1.5 text-sm font-semibold text-ink">{projectPhaseLabels[project.phase] ?? project.phase}</dd></div>
          <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Assigned To</dt><dd className="mt-1.5 text-sm font-semibold text-ink">{activeProjectAssignments.length ? [...new Set(activeProjectAssignments.map((assignment) => assignment.assigneeName))].join(", ") : "Not assigned"}</dd></div>
          {projectTesters.length > 0 && <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Testing assigned to</dt><dd className="mt-1.5 text-sm font-semibold text-ink">{projectTesters.join(", ")}</dd></div>}
          <div className="lg:col-span-3"><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Description</dt><dd className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-ink">{project.description?.trim() || <span className="text-muted">Description is not currently available.</span>}</dd></div>
          <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Source type</dt><dd className="mt-1.5 text-sm font-medium text-ink">{project.sourceType === "GIT" ? <span className="inline-flex items-center gap-1.5"><GitBranch className="h-3.5 w-3.5 text-brand" aria-hidden="true" /> GitHub / Git</span> : project.sourceType === "LOCAL" ? <span className="inline-flex items-center gap-1.5"><FolderOpenDot className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" /> Local folder</span> : "Not configured"}</dd></div>
          <div className="min-w-0 lg:col-span-2"><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Source location</dt><dd className="mt-1.5 break-all text-sm text-ink">{project.sourceLocation ? project.sourceType === "GIT" ? <a href={sourceHref ?? project.sourceLocation} target="_blank" rel="noreferrer noopener" className="font-mono text-brand underline decoration-brand/30 underline-offset-2">{project.sourceLocation}</a> : <span className="font-mono">{project.sourceLocation}</span> : <span className="text-muted">No source location configured.</span>}</dd></div>
        </dl>

        <div className="flex flex-col gap-4 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
            <span>Created <span className="font-medium text-ink">{project.createdAt.toISOString().slice(0, 10)}</span></span>
            <span>Last edited <span className="font-medium text-ink">{project.updatedAt.toISOString().slice(0, 10)}</span></span>
            <span>Modules <span className="font-medium text-ink">{modules.length}</span></span>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            {project.sourceType === "GIT" && project.sourceLocation && <RepoCloneButton projectId={project.id} repoUrl={project.sourceLocation} />}
            {project.sourceLocation && (canAssign || admin) && (
              <ActionForm action={startRepoRunAction} submitLabel="Run project test" pendingLabel="Starting..." className="shrink-0">
                <input type="hidden" name="projectId" value={project.id} />
                <input type="hidden" name="sourceType" value={project.sourceType ?? "GIT"} />
                {project.sourceType === "LOCAL" ? <input type="hidden" name="localPath" value={project.sourceLocation ?? ""} /> : <>
                  <input type="hidden" name="repoUrl" value={project.sourceLocation ?? ""} />
                  <input type="hidden" name="branch" value="main" />
                  <input type="hidden" name="defaultBranch" value="main" />
                </>}
              </ActionForm>
            )}
          </div>
        </div>
      </section>

      <section className="ui-card overflow-hidden">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
          <div>
            <h2 className="text-base font-bold text-ink">Modules</h2>
            <p className="mt-1 text-sm text-muted">Modules are listed in the order they were created.</p>
          </div>
          {canAssign && <ModuleCreateModal projectId={project.id} />}
        </header>
      {modules.length === 0 ? (
          <p className="p-5 text-sm text-muted">{admin || canAssign ? "No modules have been added to this project yet." : "No modules assigned to you in this project."}</p>
        ) : <>
          <div className="hidden overflow-x-auto md:block">
            <table className="ui-table">
              <thead className="text-muted">
                <tr><th className="py-3 pl-4 pr-4 text-left">Module</th><th className="py-3 pr-4 text-left">Phase</th><th className="py-3 pr-4 text-left">Created</th><th className="py-3 pr-4 text-left">Completed</th><th className="py-3 pr-4 text-left">Status</th><th className="py-3 pr-4 text-left">Assigned To</th>{(canAssign || (admin && project.sourceLocation)) && <th className="py-3 pl-2 pr-4 text-right">Actions</th>}</tr>
              </thead>
              <tbody>
                {modules.map((mod) => {
                  const summary = moduleAssignmentSummary.get(mod.id);
                  const moduleTesters = testingAssigneesByModule.get(mod.id) ?? [];
                  const assignedNames = moduleTesters.length ? moduleTesters : summary?.assignees ?? [];
                  const hasTestAssignment = moduleTesters.length > 0;
                  return <tr key={mod.id} className="border-t align-top">
                    <td className="py-3 pl-4 pr-4"><div className="font-semibold text-ink">{mod.name}</div><div className="mt-0.5 font-mono text-xs text-muted">{mod.code}</div>{mod.description && <p className="mt-1 max-w-sm text-xs text-muted">{mod.description}</p>}</td>
                    <td className="py-3 pr-4 text-sm text-ink">{modulePhaseLabels[mod.phase] ?? mod.phase}</td>
                    <td className="whitespace-nowrap py-3 pr-4 text-sm text-muted">{mod.createdAt.toISOString().slice(0, 10)}</td>
                    <td className="whitespace-nowrap py-3 pr-4 text-sm text-muted">{summary?.completedAt?.toISOString().slice(0, 10) ?? "—"}</td>
                    <td className="py-3 pr-4"><StatusBadge value={mod.isActive ? "ACTIVE" : "INACTIVE"} label={mod.isActive ? "Active" : "Inactive"} /></td>
                    <td className="py-3 pr-4 text-sm text-ink">{assignedNames.length ? assignedNames.join(", ") : "Not assigned"}</td>
                    {(canAssign || (admin && project.sourceLocation)) && <td className="py-3 pr-4 text-right"><div className="flex flex-wrap justify-end gap-2">
                      {canAssign && mod.isActive && <><ModuleEditModal module={{ id: mod.id, projectId: project.id, name: mod.name, code: mod.code, description: mod.description, phase: mod.phase }} />{mod.phase === "TESTING" ? <TestingAssignmentCreateModal projects={[{ id: project.id, name: project.name, code: project.code }]} modules={[{ id: mod.id, projectId: project.id, name: mod.name, code: mod.code }]} testers={testingMembers} initialProjectId={project.id} initialModuleId={mod.id} triggerLabel={hasTestAssignment ? "Test Assigned" : "Assign testing"} /> : <ModuleAssignModal projectId={project.id} module={{ id: mod.id, name: mod.name, code: mod.code }} members={assignableMembers} />}</>}
                      {(canAssign || admin) && project.sourceLocation && mod.isActive && <ActionForm action={startRepoRunAction} submitLabel="Run module test" pendingLabel="Starting..." size="sm" className="inline-flex">
                        <input type="hidden" name="projectId" value={project.id} />
                        <input type="hidden" name="moduleId" value={mod.id} />
                        <input type="hidden" name="sourceType" value={project.sourceType ?? "GIT"} />
                        {project.sourceType === "LOCAL" ? <input type="hidden" name="localPath" value={project.sourceLocation} /> : <><input type="hidden" name="repoUrl" value={project.sourceLocation} /><input type="hidden" name="branch" value="qa/tests" /><input type="hidden" name="defaultBranch" value="main" /></>}
                      </ActionForm>}
                    </div></td>}
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
          <div className="grid gap-3 p-3 md:hidden">
            {modules.map((mod) => {
              const summary = moduleAssignmentSummary.get(mod.id);
              const moduleTesters = testingAssigneesByModule.get(mod.id) ?? [];
              const assignedNames = moduleTesters.length ? moduleTesters : summary?.assignees ?? [];
              const hasTestAssignment = moduleTesters.length > 0;
              return <article key={mod.id} className="rounded-2xl border border-line bg-surface p-4">
                <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="truncate text-sm font-semibold text-ink">{mod.name}</h3><p className="mt-0.5 font-mono text-xs text-muted">{mod.code}</p><p className="mt-1 text-xs font-medium text-brand">{modulePhaseLabels[mod.phase] ?? mod.phase}</p></div><StatusBadge value={mod.isActive ? "ACTIVE" : "INACTIVE"} label={mod.isActive ? "Active" : "Inactive"} /></div>
                {mod.description && <p className="mt-2 text-sm text-muted">{mod.description}</p>}
                <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
                  <div><dt className="font-semibold uppercase tracking-wide text-muted">Created</dt><dd className="mt-1 text-sm text-ink">{mod.createdAt.toISOString().slice(0, 10)}</dd></div>
                  <div><dt className="font-semibold uppercase tracking-wide text-muted">Completed</dt><dd className="mt-1 text-sm text-ink">{summary?.completedAt?.toISOString().slice(0, 10) ?? "—"}</dd></div>
                  <div className="col-span-2"><dt className="font-semibold uppercase tracking-wide text-muted">Assigned To</dt><dd className="mt-1 text-sm text-ink">{assignedNames.length ? assignedNames.join(", ") : "Not assigned"}</dd></div>
                </dl>
                {(canAssign || (admin && project.sourceLocation)) && <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
                  {canAssign && mod.isActive && <><ModuleEditModal module={{ id: mod.id, projectId: project.id, name: mod.name, code: mod.code, description: mod.description, phase: mod.phase }} />{mod.phase === "TESTING" ? <TestingAssignmentCreateModal projects={[{ id: project.id, name: project.name, code: project.code }]} modules={[{ id: mod.id, projectId: project.id, name: mod.name, code: mod.code }]} testers={testingMembers} initialProjectId={project.id} initialModuleId={mod.id} triggerLabel={hasTestAssignment ? "Test Assigned" : "Assign testing"} /> : <ModuleAssignModal projectId={project.id} module={{ id: mod.id, name: mod.name, code: mod.code }} members={assignableMembers} />}</>}
                  {(canAssign || admin) && project.sourceLocation && mod.isActive && <ActionForm action={startRepoRunAction} submitLabel="Run module test" pendingLabel="Starting..." size="sm" className="w-full"><input type="hidden" name="projectId" value={project.id} /><input type="hidden" name="moduleId" value={mod.id} /><input type="hidden" name="sourceType" value={project.sourceType ?? "GIT"} />{project.sourceType === "LOCAL" ? <input type="hidden" name="localPath" value={project.sourceLocation} /> : <><input type="hidden" name="repoUrl" value={project.sourceLocation} /><input type="hidden" name="branch" value="qa/tests" /><input type="hidden" name="defaultBranch" value="main" /></>}</ActionForm>}
                </div>}
              </article>;
            })}
          </div>
        </>}
      </section>

      <TestingReportsPanel assignments={testingAssignments} publishedReports={publishedTestingReports} />

      <div className="space-y-5">
        <ChangeHistoryPanel title="Project Change History" rows={projectHistory} />
        <ChangeHistoryPanel title="Module Change History" rows={moduleHistory} moduleNames={new Map(modules.map((module) => [module.id, module.name]))} />
      </div>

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
            No test history yet for this project. {project.sourceLocation ? "Use “Run project test” above to create the first run." : "Set a project source, then run a test."}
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
