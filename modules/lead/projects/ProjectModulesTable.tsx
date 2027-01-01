"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { createUiColumnHelper, DataTable, type UiColumnDef } from "../../../components/ui/DataTable";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { modulePhaseLabels } from "../../../lib/data/types";
import { ModuleAssigneeSelect } from "./ModuleAssigneeSelect";

type AssignableMember = { id: string; name: string; designation: string; role: string };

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
  assignedMemberId?: string;
};

const helper = createUiColumnHelper<ProjectModuleTableRow>();

export function ProjectModulesTable({
  projectId,
  modules,
  assignableMembers,
}: {
  projectId: number;
  modules: ProjectModuleTableRow[];
  assignableMembers?: AssignableMember[];
}) {
  const columns: UiColumnDef<ProjectModuleTableRow>[] = [
    helper.accessor((row) => `${row.name} ${row.code} ${row.description}`, {
      id: "module",
      header: "Module",
      cell: ({ row }) => {
        const moduleRecord = row.original;
        return <div className="flex justify-center">
          <div className="w-fit min-w-48 max-w-sm text-left">
          <Link href={`/projects/${projectId}/modules/${moduleRecord.id}`} className="group inline-flex items-center gap-1.5 font-semibold text-ink hover:text-brand">
            {moduleRecord.name}<ArrowUpRight className="h-3.5 w-3.5 text-brand opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
          </Link>
          <p className="mt-0.5 font-mono text-xs text-muted">{moduleRecord.code}</p>
          {moduleRecord.description && <p className="mt-1 max-w-sm text-xs leading-5 text-muted">{moduleRecord.description}</p>}
          </div>
        </div>;
      },
    }),
    helper.accessor((row) => modulePhaseLabels[row.phase] ?? row.phase, { id: "phase", header: "Module phase" }),
    helper.accessor((row) => row.assignedNames.join(" "), {
      id: "assignedTo",
      header: "Assigned to",
      cell: ({ row }) => assignableMembers
        ? <ModuleAssigneeSelect module={{ ...row.original, assignedMemberId: row.original.assignedMemberId }} members={assignableMembers} />
        : row.original.assignedNames.length
          ? <div className="min-w-32 text-sm font-medium text-ink">{row.original.assignedNames.join(", ")}</div>
          : <span className="text-sm text-muted">Not assigned</span>,
    }),
    helper.accessor("createdAt", { header: "Created" }),
    helper.accessor("completedAt", { header: "Completed", cell: ({ getValue }) => getValue() || "—" }),
    helper.accessor((row) => row.isActive ? "ACTIVE" : "INACTIVE", {
      id: "status",
      header: "Status",
      cell: ({ row }) => <StatusBadge value={row.original.isActive ? "ACTIVE" : "INACTIVE"} label={row.original.isActive ? "Active" : "Inactive"} />,
    }),
    helper.display({
      id: "actions",
      header: "Details",
      cell: ({ row }) => <Link href={`/projects/${projectId}/modules/${row.original.id}`} className="ui-btn-secondary min-h-9 px-3 text-xs no-underline">View details <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>,
    }),
  ];

  return <DataTable
    data={modules}
    columns={columns}
    getRowId={(row) => String(row.id)}
    getRowHref={(row) => `/projects/${projectId}/modules/${row.id}`}
    getRowLabel={(row) => `Open ${row.name} module details`}
    caption="Project modules"
    centered
    searchPlaceholder="Search module, code, phase, or assignee..."
    emptyTitle="No modules found"
    emptyDescription="Add a module to this project to track its phase and assignments."
    bare
  />;
}
