"use client";

import { createUiColumnHelper, DataTable, type UiColumnDef } from "../../../components/ui/DataTable";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { ActionForm } from "../../../components/ui/ActionForm";
import { ModuleEditModal } from "./ModuleEditModal";
import { ModuleAssignModal } from "./ModuleAssignModal";
import { TestingAssignmentCreateModal } from "../../../features/testing-assignments/TestingAssignmentCreateModal";
import { startRepoRunAction } from "../../../features/repo-runs/actions";
import { modulePhaseLabels } from "../../../lib/data/types";

type Member = { id: string; name: string; designation: string; role: string; isSelf?: boolean };
type Project = { id: number; name: string; code: string; sourceType: string | null; sourceLocation: string | null };
export type ProjectModuleTableRow = {
  id: number;
  projectId: number;
  name: string;
  code: string;
  description: string;
  phase: string;
  isActive: boolean;
  createdAt: string;
  completedAt: string;
  assignedNames: string[];
  hasTestAssignment: boolean;
};

const helper = createUiColumnHelper<ProjectModuleTableRow>();

export function ProjectModulesTable({
  project,
  modules,
  canAssign,
  admin,
  members,
  testers,
}: {
  project: Project;
  modules: ProjectModuleTableRow[];
  canAssign: boolean;
  admin: boolean;
  members: Member[];
  testers: { id: string; name: string; designation: string; isSelf?: boolean }[];
}) {
  const hasActions = canAssign || (admin && Boolean(project.sourceLocation));
  const columns: UiColumnDef<ProjectModuleTableRow>[] = [
    helper.accessor((row) => `${row.name} ${row.code} ${row.description}`, {
      id: "module",
      header: "Module",
      cell: ({ row }) => <div className="min-w-44"><p className="font-semibold text-ink">{row.original.name}</p><p className="mt-0.5 font-mono text-xs text-muted">{row.original.code}</p>{row.original.description && <p className="mt-1 max-w-sm text-xs text-muted">{row.original.description}</p>}</div>,
    }),
    helper.accessor((row) => modulePhaseLabels[row.phase] ?? row.phase, { id: "phase", header: "Phase" }),
    helper.accessor("createdAt", { header: "Created" }),
    helper.accessor("completedAt", { header: "Completed", cell: ({ getValue }) => getValue() || "—" }),
    helper.accessor((row) => row.isActive ? "ACTIVE" : "INACTIVE", {
      id: "status",
      header: "Status",
      cell: ({ row }) => <StatusBadge value={row.original.isActive ? "ACTIVE" : "INACTIVE"} label={row.original.isActive ? "Active" : "Inactive"} />,
    }),
    helper.accessor((row) => row.assignedNames.join(", ") || "Not assigned", {
      id: "assignedTo",
      header: "Assigned to",
      cell: ({ row }) => <span className="block min-w-32 max-w-64 text-sm text-ink">{row.original.assignedNames.join(", ") || "Not assigned"}</span>,
    }),
    ...(hasActions ? [helper.display({
      id: "actions",
      header: "Actions",
      cell: ({ row }) => {
        const mod = row.original;
        return <div className="flex min-w-56 flex-wrap gap-2">
          {canAssign && mod.isActive && <>
            <ModuleEditModal module={{ id: mod.id, projectId: project.id, name: mod.name, code: mod.code, description: mod.description, phase: mod.phase }} />
            {mod.phase === "TESTING" ? <TestingAssignmentCreateModal
              projects={[{ id: project.id, name: project.name, code: project.code }]}
              modules={[{ id: mod.id, projectId: project.id, name: mod.name, code: mod.code }]}
              testers={testers}
              initialProjectId={project.id}
              initialModuleId={mod.id}
              triggerLabel={mod.hasTestAssignment ? "Test Assigned" : "Assign testing"}
            /> : <ModuleAssignModal projectId={project.id} module={{ id: mod.id, name: mod.name, code: mod.code }} members={members} />}
          </>}
          {(canAssign || admin) && project.sourceLocation && mod.isActive && <ActionForm action={startRepoRunAction} submitLabel="Run module test" pendingLabel="Starting..." size="sm">
            <input type="hidden" name="projectId" value={project.id} />
            <input type="hidden" name="moduleId" value={mod.id} />
            <input type="hidden" name="sourceType" value={project.sourceType ?? "GIT"} />
            {project.sourceType === "LOCAL" ? <input type="hidden" name="localPath" value={project.sourceLocation} /> : <><input type="hidden" name="repoUrl" value={project.sourceLocation} /><input type="hidden" name="branch" value="qa/tests" /><input type="hidden" name="defaultBranch" value="main" /></>}
          </ActionForm>}
        </div>;
      },
    })] : []),
  ];

  return <DataTable
    data={modules}
    columns={columns}
    getRowId={(row) => String(row.id)}
    caption="Project modules"
    searchPlaceholder="Search module name, code, phase, or assignee..."
    emptyTitle="No modules found"
    emptyDescription="Add a module to this project to track its phase and assignments."
    bare
  />;
}
