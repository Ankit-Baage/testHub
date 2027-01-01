"use client";

import Link from "next/link";
import { ArrowUpRight, ClipboardList } from "lucide-react";
import { createUiColumnHelper, DataTable, type UiColumnDef } from "../../../components/ui/DataTable";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { assignmentExecutionModeLabels, type AssignmentExecutionMode, formatStatus } from "../../../lib/data/types";

export type MyAssignmentItem = {
  id: number;
  href: string;
  projectName: string;
  projectCode: string;
  workName: string;
  workCode: string;
  executionMode: AssignmentExecutionMode;
  assignedAt: string;
  dueDate: string | null;
  status: string;
  assignedBy: string;
};

const column = createUiColumnHelper<MyAssignmentItem>();

export function MyAssignmentsTable({ rows }: { rows: MyAssignmentItem[] }) {
  const columns: UiColumnDef<MyAssignmentItem>[] = [
    column.accessor((row) => row.id, {
      id: "id",
      header: "Assignment",
      cell: ({ row }) => <Link href={row.original.href} className="inline-flex min-h-9 items-center gap-1 font-mono text-sm font-semibold text-brand no-underline hover:underline">#{row.original.id}<ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>,
    }),
    column.accessor((row) => `${row.projectName} ${row.projectCode}`, {
      id: "project",
      header: "Project",
      cell: ({ row }) => <div><p className="font-semibold text-ink">{row.original.projectName}</p><p className="mt-0.5 font-mono text-xs text-muted">{row.original.projectCode}</p></div>,
    }),
    column.accessor((row) => `${row.workName} ${row.workCode}`, {
      id: "work",
      header: "Work",
      cell: ({ row }) => <div><p className="font-medium text-ink">{row.original.workName}</p>{row.original.workCode && <p className="mt-0.5 font-mono text-xs text-muted">{row.original.workCode}</p>}</div>,
    }),
    column.accessor("executionMode", { header: "Run method", cell: ({ row }) => <span className="whitespace-nowrap text-xs font-medium text-muted">{assignmentExecutionModeLabels[row.original.executionMode]}</span> }),
    column.accessor("assignedAt", { header: "Assigned date", cell: ({ row }) => <span className="whitespace-nowrap text-sm text-muted">{row.original.assignedAt}</span> }),
    column.accessor("dueDate", { header: "Due date", cell: ({ row }) => <span className="text-sm text-muted">{row.original.dueDate ?? "Not set"}</span> }),
    column.accessor("status", { header: "Status", cell: ({ row }) => <StatusBadge value={row.original.status} label={formatStatus(row.original.status)} /> }),
  ];

  return <section className="ui-card overflow-hidden">
    {rows.length === 0 ? <div className="grid min-h-60 place-items-center p-6 text-center"><div><span className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-brand-soft text-brand"><ClipboardList className="h-5 w-5" aria-hidden="true" /></span><h2 className="mt-3 text-sm font-bold text-ink">No assignments yet</h2><p className="mt-1 text-xs text-muted">Work assigned to you will appear here.</p></div></div> : <>
      <div className="hidden lg:block"><DataTable data={rows} columns={columns} getRowId={(row) => `${row.href}:${row.id}`} getRowHref={(row) => row.href} getRowLabel={(row) => `Open assignment ${row.id}`} searchPlaceholder="Search assignment, project, or module..." caption="My assignments" centered bare /></div>
      <div className="grid gap-3 p-3 lg:hidden">{rows.map((row) => <article key={`${row.href}-${row.id}`} className="rounded-2xl border border-line bg-surface p-4">
        <div className="flex items-start justify-between gap-3"><div className="min-w-0"><Link href={row.href} className="inline-flex items-center gap-1 font-mono text-sm font-bold text-brand no-underline hover:underline">Assignment #{row.id}<ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /></Link><p className="mt-2 truncate text-sm font-semibold text-ink">{row.projectName}<span className="ml-2 font-mono text-xs text-muted">{row.projectCode}</span></p><p className="mt-1 truncate text-sm text-ink">{row.workName}{row.workCode && <span className="ml-2 font-mono text-xs text-muted">{row.workCode}</span>}</p></div><StatusBadge value={row.status} label={formatStatus(row.status)} /></div>
        <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-line pt-3 text-xs"><div><dt className="font-semibold uppercase tracking-wide text-muted">Assigned date</dt><dd className="mt-1 text-sm text-ink">{row.assignedAt}</dd></div><div><dt className="font-semibold uppercase tracking-wide text-muted">Due date</dt><dd className="mt-1 text-sm text-ink">{row.dueDate ?? "Not set"}</dd></div><div><dt className="font-semibold uppercase tracking-wide text-muted">Run method</dt><dd className="mt-1 text-sm text-ink">{assignmentExecutionModeLabels[row.executionMode]}</dd></div><div><dt className="font-semibold uppercase tracking-wide text-muted">Assigned by</dt><dd className="mt-1 text-sm text-ink">{row.assignedBy}</dd></div></dl>
      </article>)}</div>
    </>}
  </section>;
}
