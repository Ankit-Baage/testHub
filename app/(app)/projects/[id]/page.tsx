import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { FileText, FolderKanban, FolderOpenDot, GitBranch, History } from "lucide-react";
import { PageHeader } from "../../../../components/ui/PageHeader";
import { ConnectivityFallback } from "../../../../components/ui/ConnectivityFallback";
import { Collapsible } from "../../../../components/ui/Collapsible";
import { StatusBadge } from "../../../../components/ui/StatusBadge";
import { requireUser } from "../../../../lib/auth/session";
import { isAdmin, isTechLead } from "../../../../config/auth";
import { getProjectById, listEnvironments, listModulesForUser } from "../../../../lib/data/projects";
import { listProjectAssignmentsForProject, listModuleAssignmentsForProject } from "../../../../lib/data/assignments";
import { listAssignableTeamMembers } from "../../../../lib/data/team";
import { listTestCasesForUser } from "../../../../lib/data/test-cases";
import { listRunsForUser } from "../../../../lib/data/runs";
import { listRepoRunsForProject, listRepoRunSteps } from "../../../../lib/data/repo-runs";
import { listRunReportFiles } from "../../../../lib/data/run-reports";
import { getAllowedRunCommands } from "../../../../lib/queue/runs";
import { assignmentStatuses, formatStatus } from "../../../../lib/data/types";
import { ActionForm } from "../../../../components/ui/ActionForm";
import { AssignmentStatusModal } from "../../../../components/ui/AssignmentStatusModal";
import { RepoCloneButton } from "../../../../components/ui/RepoCloneButton";
import { SelectField } from "../../../../components/ui/SelectField";
import { TextAreaField } from "../../../../components/ui/TextAreaField";
import { projectSourceHref } from "../../../../lib/projects/source";
import { formatDurationMs } from "../../../../lib/repo-runs/plan";
import { startRepoRunAction } from "../../../../features/repo-runs/actions";
import {
  createEnvironmentAction,
  createModuleAction,
  updateProjectAction,
} from "../../../../features/projects/actions";
import {
  assignModuleAction,
  assignProjectAction,
  removeModuleAssignmentAction,
  removeProjectAssignmentAction,
  updateModuleAssignmentStatusAction,
  updateProjectAssignmentStatusAction,
} from "../../../../features/assignments/actions";
import { createTestCaseAction } from "../../../../features/test-cases/actions";
import { createRunAction } from "../../../../features/runs/actions";
import {
  listQualityGatePolicies,
  evaluateProjectQualityGates,
  qualityGateTypeLabel,
  qualityGatePolicyTypes,
} from "../../../../lib/data/quality-gates";
import {
  createQualityGatePolicyAction,
  deleteQualityGatePolicyAction,
  toggleQualityGatePolicyAction,
} from "../../../../features/quality-gates/actions";

export const metadata = { title: "Project — DevCrew" };

type Props = { params: Promise<{ id: string }> };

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

  const [environments, modules, projectAssignments, moduleAssignments, teamMembers, testCases, runs, repoRuns, gatePolicies, gateEvaluations] = await Promise.all([
    listEnvironments(projectId),
    listModulesForUser(user, projectId),
    canViewAssignments ? listProjectAssignmentsForProject(projectId) : Promise.resolve([]),
    canViewAssignments ? listModuleAssignmentsForProject(projectId) : Promise.resolve([]),
    canAssign ? listAssignableTeamMembers(user) : Promise.resolve([]),
    listTestCasesForUser(user, { projectId }),
    listRunsForUser(user, projectId),
    listRepoRunsForProject(user, projectId, 20),
    listQualityGatePolicies(projectId),
    evaluateProjectQualityGates(projectId),
  ]);
  const allowedRunCommands = isTechLead(user.role) ? getAllowedRunCommands() : [];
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
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Project source</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {project.sourceType === "GIT" ? (
                  <span className="ui-badge ui-badge-info">
                    <GitBranch className="h-3 w-3" aria-hidden="true" /> GitHub / Git
                  </span>
                ) : project.sourceType === "LOCAL" ? (
                  <span className="ui-badge ui-badge-warning">
                    <FolderOpenDot className="h-3 w-3" aria-hidden="true" /> Local folder
                  </span>
                ) : (
                  <span className="text-sm text-muted">No source configured.</span>
                )}
                {project.sourceType === "GIT" && project.sourceLocation ? (
                  <RepoCloneButton
                    projectId={project.id}
                    repoUrl={project.sourceLocation}
                    sourceHref={sourceHref}
                  />
                ) : project.sourceType === "LOCAL" && project.sourceLocation ? (
                  <span className="break-all font-mono text-xs text-ink/85">{project.sourceLocation}</span>
                ) : null}
              </div>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
              <span>Included on <span className="font-medium text-ink">{project.createdAt.toISOString().slice(0, 10)}</span></span>
              <span>Last edited on <span className="font-medium text-ink">{project.updatedAt.toISOString().slice(0, 10)}</span></span>
              <span>Modules <span className="font-medium text-ink">{modules.length}</span></span>
            </div>
          </div>

          {project.sourceLocation && (project.sourceType === "LOCAL" || admin) && (
            <ActionForm action={startRepoRunAction} submitLabel="Run project test" pendingLabel="Starting..." className="shrink-0">
              <input type="hidden" name="projectId" value={project.id} />
              <input type="hidden" name="sourceType" value={project.sourceType ?? "GIT"} />
              {project.sourceType === "LOCAL" ? (
                <input type="hidden" name="localPath" value={project.sourceLocation ?? ""} />
              ) : (
                <>
                  <input type="hidden" name="repoUrl" value={project.sourceLocation ?? ""} />
                  <input type="hidden" name="branch" value="main" />
                  <input type="hidden" name="defaultBranch" value="main" />
                </>
              )}
            </ActionForm>
          )}
        </div>
      </section>

      {isTechLead(user.role) && (
        <section className="ui-card p-4">
          <h2 className="font-medium">Edit project</h2>
          <ActionForm action={updateProjectAction} submitLabel="Save project" className="mt-4 space-y-3">
            <input type="hidden" name="projectId" value={project.id} />
            <input type="hidden" name="updateSource" value="true" />
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-sm">
                <span className="ui-label">Name</span>
                <input name="name" defaultValue={project.name} required maxLength={120} className="ui-input w-full" />
              </label>
              <label className="block text-sm">
                <span className="ui-label">Code</span>
                <input name="code" defaultValue={project.code} required maxLength={40} className="ui-input w-full" />
              </label>
              <SelectField name="status" label="Status" defaultValue={project.status} options={[{value:"ACTIVE",label:"Active"},{value:"ARCHIVED",label:"Archived"}]} />
            </div>
            <TextAreaField id="project-edit-description" name="description" label="Description" defaultValue={project.description} maxLength={2000} rows={3} />
            <div className="grid gap-3 sm:grid-cols-3">
              <SelectField name="sourceType" label="Source type" defaultValue={project.sourceType ?? ""} options={[{value:"",label:"No source yet"},{value:"GIT",label:"GitHub / Git URL"},{value:"LOCAL",label:"Local folder"}]} />
              <label className="block text-sm sm:col-span-2">
                <span className="ui-label">GitHub link or local folder path</span>
                <input
                  name="sourceLocation"
                  defaultValue={project.sourceLocation ?? ""}
                  maxLength={500}
                  className="ui-input w-full"
                  placeholder="https://github.com/org/repo.git or E:\office__project\admin-frontend"
                />
              </label>
            </div>
          </ActionForm>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="ui-card p-4">
          <h2 className="font-medium">Environments</h2>
          {environments.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No environments yet.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {environments.map((env) => (
                <li key={env.id} className="border-t pt-2">
                  <div className="font-medium">{env.name} <span className="text-muted">({env.code})</span></div>
                  {env.description && <div className="text-muted">{env.description}</div>}
                </li>
              ))}
            </ul>
          )}
          {isTechLead(user.role) && (
            <div className="mt-4 border-t pt-4">
              <h3 className="text-sm font-medium">Add environment</h3>
              <ActionForm action={createEnvironmentAction} submitLabel="Add environment" className="mt-3 space-y-3">
                <input type="hidden" name="projectId" value={project.id} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <input name="name" required maxLength={120} placeholder="Name" className="ui-input w-full text-sm" />
                  <input name="code" required maxLength={40} placeholder="CODE" className="ui-input w-full text-sm" />
                </div>
                <input name="description" maxLength={2000} placeholder="Description (optional)" className="ui-input w-full text-sm" />
              </ActionForm>
            </div>
          )}
        </section>

        <section className="ui-card p-4">
          <h2 className="font-medium">Modules</h2>
          {modules.length === 0 ? (
            <p className="mt-3 text-sm text-muted">
              {admin ? "No modules yet." : "No modules assigned to you in this project."}
            </p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {modules.map((mod) => {
                const suggestedBranch = `qa/tests/${mod.code.trim().toLowerCase().replace(/[^a-z0-9._-]+/g, "-")}`;
                return (
                  <li key={mod.id} className="flex flex-wrap items-start justify-between gap-2 border-t pt-2">
                    <div>
                      <div className="font-medium">{mod.name} <span className="text-muted">({mod.code})</span></div>
                      {mod.description && <div className="text-muted">{mod.description}</div>}
                      <div className="mt-1 text-xs text-muted">
                        Tests in <code className="font-mono">tasks/</code> · Branch <code className="font-mono">{suggestedBranch}</code>
                      </div>
                    </div>
                    {admin && project.sourceLocation && (
                      <ActionForm action={startRepoRunAction} submitLabel="Run module test" pendingLabel="Starting..." size="sm" className="shrink-0">
                        <input type="hidden" name="projectId" value={project.id} />
                        <input type="hidden" name="sourceType" value={project.sourceType ?? "GIT"} />
                        {project.sourceType === "LOCAL" ? (
                          <input type="hidden" name="localPath" value={project.sourceLocation ?? ""} />
                        ) : (
                          <>
                            <input type="hidden" name="repoUrl" value={project.sourceLocation ?? ""} />
                            <input type="hidden" name="branch" value={suggestedBranch} />
                            <input type="hidden" name="defaultBranch" value="main" />
                          </>
                        )}
                      </ActionForm>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {isTechLead(user.role) && (
            <div className="mt-4 border-t pt-4">
              <h3 className="text-sm font-medium">Add module</h3>
              <ActionForm action={createModuleAction} submitLabel="Add module" className="mt-3 space-y-3">
                <input type="hidden" name="projectId" value={project.id} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <input name="name" required maxLength={120} placeholder="Name" className="ui-input w-full text-sm" />
                  <input name="code" required maxLength={40} placeholder="CODE" className="ui-input w-full text-sm" />
                </div>
                <input name="description" maxLength={2000} placeholder="Description (optional)" className="ui-input w-full text-sm" />
              </ActionForm>
            </div>
          )}
        </section>
      </div>

      {canViewAssignments && (
        <>
          <section className="ui-card p-4">
            <h2 className="font-medium">Project assignments</h2>
            <p className="mt-1 text-sm text-muted">{canAssign ? "Assign this project to a member of your team, or update an existing assignment." : "Read-only organization oversight."}</p>
            {canAssign && <ActionForm action={assignProjectAction} submitLabel="Save project assignment" className="mt-4 space-y-3">
              <input type="hidden" name="projectId" value={project.id} />
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <SelectField name="assigneeId" label="Team member" required defaultValue="" options={[{value:"",label:"Select team member"}, ...teamMembers.filter((member) => member.isActive).map((member) => ({ value: String(member.id), label: `${member.name} (${member.email})` }))]} />
                <SelectField name="status" label="Status" defaultValue="NOT_STARTED" options={assignmentStatuses.map((status) => ({ value: status, label: formatStatus(status) }))} />
                <label className="block text-sm">
                  <span className="ui-label">Due date</span>
                  <input type="date" name="dueDate" className="ui-input w-full" />
                </label>
                <label className="block text-sm">
                  <span className="ui-label">Note</span>
                  <input name="note" maxLength={2000} className="ui-input w-full" />
                </label>
              </div>
            </ActionForm>}

            {activeProjectAssignments.length === 0 ? (
              <p className="mt-4 text-sm text-muted">No project assignments.</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="ui-table">
                  <thead className="text-muted">
                    <tr><th className="py-2 pr-3 text-center">Team member</th><th className="py-2 pr-3 text-center">Status</th><th className="py-2 pr-3 text-center">Due</th>{canAssign && <th className="py-2 text-center">Actions</th>}</tr>
                  </thead>
                  <tbody>
                    {activeProjectAssignments.map((a) => (
                      <tr key={a.id} className="border-t align-top">
                        <td className="py-2 pr-3 text-center"><div>{a.assigneeName}</div><div className="text-xs text-muted">{a.assigneeEmail}</div></td>
                        <td className="py-2 pr-3 text-center"><StatusBadge value={a.status} label={formatStatus(a.status)} /></td>
                        <td className="py-2 pr-3 text-center">{a.dueDate ?? "—"}</td>
                        {canAssign && <td className="py-2 text-center">
                          <div className="flex flex-wrap items-center justify-center gap-2">
                            <AssignmentStatusModal
                              action={updateProjectAssignmentStatusAction}
                              assignmentId={a.id}
                              currentStatus={a.status}
                            />
                            <ActionForm action={removeProjectAssignmentAction} submitLabel="Remove" variant="danger" className="flex items-end" size="sm">
                              <input type="hidden" name="assignmentId" value={a.id} />
                            </ActionForm>
                          </div>
                        </td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="ui-card p-4">
            <h2 className="font-medium">Module assignments</h2>
            <p className="mt-1 text-sm text-muted">{canAssign ? "Assign selected modules to team members. Module assignment also grants access to that project." : "Read-only organization oversight."}</p>
            {canAssign && <ActionForm action={assignModuleAction} submitLabel="Save module assignment" className="mt-4 space-y-3">
              <input type="hidden" name="projectId" value={project.id} />
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <SelectField name="moduleId" label="Module" required defaultValue="" options={[{value:"",label:"Select module"}, ...modules.map((mod) => ({ value: String(mod.id), label: `${mod.name} (${mod.code})` }))]} />
                <SelectField name="assigneeId" label="Team member" required defaultValue="" options={[{value:"",label:"Select team member"}, ...teamMembers.filter((member) => member.isActive).map((member) => ({ value: String(member.id), label: `${member.name} (${member.email})` }))]} />
                <SelectField name="status" label="Status" defaultValue="NOT_STARTED" options={assignmentStatuses.map((status) => ({ value: status, label: formatStatus(status) }))} />
                <label className="block text-sm">
                  <span className="ui-label">Due date</span>
                  <input type="date" name="dueDate" className="ui-input w-full" />
                </label>
                <label className="block text-sm">
                  <span className="ui-label">Note</span>
                  <input name="note" maxLength={2000} className="ui-input w-full" />
                </label>
              </div>
            </ActionForm>}

            {activeModuleAssignments.length === 0 ? (
              <p className="mt-4 text-sm text-muted">No module assignments.</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="ui-table">
                  <thead className="text-muted">
                    <tr><th className="py-2 pr-3 text-center">Module</th><th className="py-2 pr-3 text-center">Team member</th><th className="py-2 pr-3 text-center">Status</th><th className="py-2 pr-3 text-center">Due</th>{canAssign && <th className="py-2 text-center">Actions</th>}</tr>
                  </thead>
                  <tbody>
                    {activeModuleAssignments.map((a) => (
                      <tr key={a.id} className="border-t align-top">
                        <td className="py-2 pr-3 text-center">{a.moduleName}<div className="text-xs text-muted">{a.moduleCode}</div></td>
                        <td className="py-2 pr-3 text-center"><div>{a.assigneeName}</div><div className="text-xs text-muted">{a.assigneeEmail}</div></td>
                        <td className="py-2 pr-3 text-center"><StatusBadge value={a.status} label={formatStatus(a.status)} /></td>
                        <td className="py-2 pr-3 text-center">{a.dueDate ?? "—"}</td>
                        {canAssign && <td className="py-2 text-center">
                          <div className="flex flex-wrap items-center justify-center gap-2">
                            <AssignmentStatusModal
                              action={updateModuleAssignmentStatusAction}
                              assignmentId={a.id}
                              currentStatus={a.status}
                            />
                            <ActionForm action={removeModuleAssignmentAction} submitLabel="Remove" variant="danger" className="flex items-end" size="sm">
                              <input type="hidden" name="assignmentId" value={a.id} />
                            </ActionForm>
                          </div>
                        </td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <section className="ui-card p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-medium">Test cases</h2>
            <p className="mt-1 text-sm text-muted">Manual and automated case definitions for this project. Automated execution is not run in Phase 4.</p>
          </div>
          <Link href={`/test-cases?projectId=${project.id}`} className="text-sm underline">Open test cases</Link>
        </div>

        {testCases.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No test cases yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="ui-table">
              <thead className="text-muted">
                <tr>
                  <th className="py-2 pr-4 text-center">Title</th><th className="py-2 pr-4 text-center">Module</th><th className="py-2 pr-4 text-center">Type</th><th className="py-2 pr-4 text-center">Status</th><th className="py-2 text-center">Updated</th>
                </tr>
              </thead>
              <tbody>
                {testCases.slice(0, 20).map((tc) => (
                  <tr key={tc.id} className="border-t">
                    <td className="py-2 pr-4 text-center"><Link href={`/test-cases/${tc.id}`} className="underline">{tc.title}</Link></td>
                    <td className="py-2 pr-4 text-muted text-center">{tc.moduleName}</td>
                    <td className="py-2 pr-4 text-center">{tc.testType}</td>
                    <td className="py-2 pr-4 text-center"><StatusBadge value={tc.status} /></td>
                    <td className="py-2 text-muted text-center">{tc.updatedAt.toISOString().slice(0, 10)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {isTechLead(user.role) && modules.length > 0 ? (
          <div className="mt-4 border-t pt-4">
            <h3 className="text-sm font-medium">Create test case</h3>
            <ActionForm action={createTestCaseAction} submitLabel="Create test case" className="mt-3 space-y-3">
              <input type="hidden" name="projectId" value={project.id} />
              <div className="grid gap-3 sm:grid-cols-2">
                <SelectField name="moduleId" label="Module" required defaultValue="" options={[{value:"",label:"Select module"}, ...modules.map((m) => ({ value: String(m.id), label: `${m.name} (${m.code})` }))]} />
                <label className="block text-sm">
                  <span className="ui-label">Title</span>
                  <input name="title" required maxLength={200} className="ui-input w-full" />
                </label>
              </div>
              <TextAreaField id="projcase-description" name="description" label="Description" maxLength={5000} rows={2} />
              <TextAreaField id="projcase-preconditions" name="preconditions" label="Preconditions" maxLength={5000} rows={2} />
              <TextAreaField id="projcase-expectedResult" name="expectedResult" label="Expected result" maxLength={5000} rows={2} />
              <div className="grid gap-3 sm:grid-cols-4">
                <SelectField name="testType" label="Type" defaultValue="MANUAL" options={[{value:"MANUAL",label:"Manual"},{value:"AUTOMATED",label:"Automated"}]} />
                <SelectField name="priority" label="Priority" defaultValue="MEDIUM" options={["LOW","MEDIUM","HIGH","CRITICAL"].map((v) => ({ value: v, label: v }))} />
                <SelectField name="severity" label="Severity" defaultValue="MEDIUM" options={["LOW","MEDIUM","HIGH","CRITICAL"].map((v) => ({ value: v, label: v }))} />
                <SelectField name="status" label="Status" defaultValue="ACTIVE" options={["DRAFT","ACTIVE","ARCHIVED"].map((v) => ({ value: v, label: v }))} />
              </div>
              <div className="space-y-2">
                <p className="text-sm font-semibold text-ink">Steps (optional)</p>
                {[0,1,2].map((i) => (
                  <div key={i} className="grid gap-2 sm:grid-cols-2">
                    <input name="stepAction" placeholder={`Step ${i + 1} action`} className="ui-input w-full text-sm" />
                    <input name="stepExpected" placeholder={`Step ${i + 1} expected result`} className="ui-input w-full text-sm" />
                  </div>
                ))}
              </div>
            </ActionForm>
          </div>
        ) : (
          <p className="mt-4 text-sm text-muted">Create a module before adding test cases.</p>
        )}
      </section>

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

      <section className="ui-card p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-medium">Automated runs</h2>
            <p className="mt-1 text-sm text-muted">Runs are queued and processed by the separate worker. Status/logs are stored in the database.</p>
          </div>
          <Link href="/runs" className="text-sm underline">All runs</Link>
        </div>

        {isTechLead(user.role) && (
          <div className="mt-4 border-t pt-4">
            <h3 className="text-sm font-medium">Start run</h3>
            {allowedRunCommands.length === 0 ? (
              <p className="mt-2 text-sm text-muted">No allowed commands configured. Set <code>TESTHUB_ALLOWED_RUN_COMMANDS</code> in <code>.env.local</code>.</p>
            ) : (
              <ActionForm action={createRunAction} submitLabel="Queue run" className="mt-3 space-y-3">
                <input type="hidden" name="projectId" value={project.id} />
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="block text-sm">
                    <span className="ui-label">Run name</span>
                    <input name="name" required maxLength={120} placeholder="Smoke run" className="ui-input w-full" />
                  </label>
                  <SelectField
                    name="moduleId"
                    label="Scope (optional)"
                    defaultValue=""
                    options={[{ value: "", label: "Whole project" }, ...modules.map((m) => ({ value: String(m.id), label: `${m.name} (${m.code})` }))]}
                  />
                  <SelectField name="commandLabel" label="Allowed command" required defaultValue="" options={[{value:"",label:"Select command"}, ...allowedRunCommands.map((c) => ({ value: c.label, label: c.label }))]} />
                  <label className="block text-sm">
                    <span className="ui-label">Environment (optional)</span>
                    <input name="environmentName" maxLength={120} placeholder="local" className="ui-input w-full" />
                  </label>
                </div>
              </ActionForm>
            )}
          </div>
        )}

        {runs.length === 0 ? (
          <p className="mt-4 text-sm text-muted">No runs for this project yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="ui-table">
              <thead className="text-muted"><tr><th className="py-2 pr-4 text-center">Run</th><th className="py-2 pr-4 text-center">Status</th><th className="py-2 pr-4 text-center">Command</th><th className="py-2 text-center">Created</th></tr></thead>
              <tbody>
                {runs.map((run) => (
                  <tr key={run.id} className="border-t">
                    <td className="py-2 pr-4 text-center"><Link href={`/runs/${run.id}`} className="underline">#{run.id} {run.name}</Link></td>
                    <td className="py-2 pr-4 text-center"><StatusBadge value={run.status} /></td>
                    <td className="py-2 pr-4 text-muted text-center">{run.commandLabel || "—"}</td>
                    <td className="py-2 text-muted text-center">{run.createdAt.toISOString().slice(0, 19).replace("T", " ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="ui-card p-4">
        <h2 className="font-medium">Quality gates</h2>
        <p className="mt-1 text-sm text-muted">Real-record checks for this project. No fake metrics.</p>

        {gateEvaluations.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No quality gate policies configured.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="ui-table">
              <thead className="text-muted">
                <tr>
                  <th className="py-2 pr-4 text-center">Policy</th>
                  <th className="py-2 pr-4 text-center">Type</th>
                  <th className="py-2 pr-4 text-center">Status</th>
                  <th className="py-2 text-center">Reason</th>
                </tr>
              </thead>
              <tbody>
                {gateEvaluations.map((g) => (
                  <tr key={g.policyId} className="border-t">
                    <td className="py-2 pr-4 text-center">{g.name}{!g.enabled ? <span className="text-muted"> (disabled)</span> : ""}</td>
                    <td className="py-2 pr-4 text-muted text-center">{qualityGateTypeLabel(g.policyType)}</td>
                    <td className="py-2 pr-4 text-center">
                      <StatusBadge value={g.status} />
                    </td>
                    <td className="py-2 text-muted text-center">{g.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {isTechLead(user.role) && (
          <div className="mt-6 space-y-4 border-t pt-4">
            <div>
              <h3 className="text-sm font-medium">Add policy</h3>
              <ActionForm action={createQualityGatePolicyAction} submitLabel="Add policy" className="mt-3 space-y-3">
                <input type="hidden" name="projectId" value={project.id} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm">
                    <span className="ui-label">Name</span>
                    <input name="name" required maxLength={120} className="ui-input w-full" placeholder="e.g. No failed manual tests" />
                  </label>
                  <SelectField name="policyType" label="Policy type" required defaultValue={qualityGatePolicyTypes[0] ?? "MIN_PASS_RATE"} options={qualityGatePolicyTypes.map((t) => ({ value: t, label: qualityGateTypeLabel(t) }))} />
                </div>
              </ActionForm>
            </div>

            {gatePolicies.length > 0 && (
              <div>
                <h3 className="text-sm font-medium">Manage policies</h3>
                <ul className="mt-3 space-y-2">
                  {gatePolicies.map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm">
                      <div>
                        <div className="font-medium">{p.name}</div>
                        <div className="text-muted">{qualityGateTypeLabel(p.policyType)} · {p.isEnabled ? "Enabled" : "Disabled"}</div>
                      </div>
                      <div className="flex gap-2">
                        <ActionForm action={toggleQualityGatePolicyAction} submitLabel={p.isEnabled ? "Disable" : "Enable"} className="flex items-center gap-2">
                          <input type="hidden" name="policyId" value={p.id} />
                          <input type="hidden" name="enabled" value={p.isEnabled ? "false" : "true"} />
                        </ActionForm>
                        <ActionForm action={deleteQualityGatePolicyAction} submitLabel="Delete" variant="danger" className="flex items-center gap-2">
                          <input type="hidden" name="policyId" value={p.id} />
                        </ActionForm>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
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
