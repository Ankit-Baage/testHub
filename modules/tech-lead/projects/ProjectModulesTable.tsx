"use client";

import { createUiColumnHelper, DataTable, type UiColumnDef } from "../../../components/ui/DataTable";
import { StatusBadge } from "../../../components/ui/StatusBadge";

export type ProjectModuleTableRow = {
  id: number;
  name: string;
  code: string;
  description: string;
  isActive: boolean;
  createdAt: string;
};

const helper = createUiColumnHelper<ProjectModuleTableRow>();

export function ProjectModulesTable({ modules }: { modules: ProjectModuleTableRow[] }) {
  const columns: UiColumnDef<ProjectModuleTableRow>[] = [
    helper.accessor((row) => `${row.name} ${row.code} ${row.description}`, {
      id: "module",
      header: "Module",
      cell: ({ row }) => <div className="mx-auto w-fit min-w-48 max-w-sm text-center"><p className="font-semibold text-ink">{row.original.name}</p><p className="mt-0.5 font-mono text-xs text-muted">{row.original.code}</p>{row.original.description && <p className="mt-1 max-w-sm text-xs leading-5 text-muted">{row.original.description}</p>}</div>,
    }),
    helper.accessor("createdAt", { header: "Created" }),
    helper.accessor((row) => row.isActive ? "ACTIVE" : "INACTIVE", {
      id: "status",
      header: "Status",
      cell: ({ row }) => <StatusBadge value={row.original.isActive ? "ACTIVE" : "INACTIVE"} label={row.original.isActive ? "Active" : "Inactive"} />,
    }),
  ];

  return <DataTable data={modules} columns={columns} getRowId={(row) => String(row.id)} caption="Project modules" centered searchPlaceholder="Search module, code, or assignee..." emptyTitle="No modules found" emptyDescription="Add a module to this project." bare />;
}
