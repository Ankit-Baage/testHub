"use client";

import Link from "next/link";
import { ArrowUpRight, Layers3 } from "lucide-react";
import { createUiColumnHelper, DataTable, type UiColumnDef } from "../../../components/ui/DataTable";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { formatStatus } from "../../../lib/data/types";
import { assignmentExecutionModeLabels, type AssignmentExecutionMode } from "../../../lib/data/types";
import type { AssignmentKind, AssignmentMember } from "./AssignmentAssigneeSelect";
import { AssignmentDeleteButton } from "./AssignmentDeleteButton";
import { AddAssignmentModal, type ExistingAssignment } from "./AddAssignmentModal";

export type AssignmentCategory = "DESIGN" | "FRONTEND" | "BACKEND" | "TESTING";

export type AssignmentListItem = {
  key: string;
  assignmentId: number;
  publicId: number;
  kind: AssignmentKind;
  category: AssignmentCategory;
  phase: string;
  projectId: number;
  projectName: string;
  projectCode: string;
  moduleId: number | null;
  moduleName: string | null;
  moduleCode: string | null;
  assigneeId: string;
  assigneeName: string;
  assigneeDesignation: string;
  executionMode: AssignmentExecutionMode;
  branchName: string;
  status: string;
  dueDate: string | null;
  href: string;
};

const phases: { id: AssignmentCategory; label: string }[] = [
  { id: "DESIGN", label: "Design" },
  { id: "FRONTEND", label: "Frontend" },
  { id: "BACKEND", label: "Backend" },
  { id: "TESTING", label: "Testing" },
];

const column = createUiColumnHelper<AssignmentListItem>();

export function AssignmentsTable({ rows, members, selectedPhase, onSelectPhase, projects, modulesByProject }: { rows: AssignmentListItem[]; members: AssignmentMember[]; selectedPhase: AssignmentCategory; onSelectPhase: (phase: AssignmentCategory) => void; projects: { id: number; name: string; code: string }[]; modulesByProject: Record<string, { id: number; name: string; code: string }[]> }) {
  const visibleRows = rows.filter((row) => row.category === selectedPhase);
  const columns: UiColumnDef<AssignmentListItem>[] = [
    column.accessor((row) => `#${row.publicId}`, {
      id: "assignmentId",
      header: "Assignment ID",
      cell: ({ row }) => <Link href={row.original.href} className="inline-flex min-h-9 items-center gap-1 font-mono text-sm font-semibold text-brand no-underline hover:underline">#{row.original.publicId}<ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>,
    }),
    column.accessor((row) => `${row.projectName} ${row.projectCode}`, {
      id: "project",
      header: "Project",
      cell: ({ row }) => <div className="min-w-36 text-center"><p className="font-semibold text-ink">{row.original.projectName}</p><p className="mt-0.5 font-mono text-xs text-muted">{row.original.projectCode}</p></div>,
    }),
    column.accessor((row) => `${row.moduleName ?? "Project level"} ${row.moduleCode ?? ""}`, {
      id: "module",
      header: "Module",
      cell: ({ row }) => <div className="min-w-32 text-center"><p className="font-medium text-ink">{row.original.moduleName ?? "Project level"}</p>{row.original.moduleCode && <p className="mt-0.5 font-mono text-xs text-muted">{row.original.moduleCode}</p>}</div>,
    }),
    column.accessor("assigneeName", {
      header: "Assigned to",
      cell: ({ row }) => <span className="block text-center"><span className="block text-sm font-medium text-ink">{row.original.assigneeName}</span><span className="mt-0.5 block text-xs text-muted">{row.original.assigneeDesignation}</span></span>,
    }),
    column.accessor("status", { header: "Status", cell: ({ row }) => <StatusBadge value={row.original.status} label={formatStatus(row.original.status)} /> }),
    column.accessor("executionMode", { header: "Run method", cell: ({ row }) => <span className="whitespace-nowrap text-xs font-medium text-muted">{assignmentExecutionModeLabels[row.original.executionMode]}</span> }),
    column.accessor((row) => row.dueDate ?? "", { id: "dueDate", header: "Due date", cell: ({ row }) => <span className="whitespace-nowrap text-sm text-muted">{row.original.dueDate ?? "Not set"}</span> }),
    column.accessor((row) => row.assignmentId, {
      id: "actions",
      header: "Actions",
      enableGlobalFilter: false,
      enableSorting: false,
      cell: ({ row }) => {
        const item = row.original;
        const assignment: ExistingAssignment = { id: item.assignmentId, kind: item.kind, projectId: item.projectId, moduleId: item.moduleId, phase: item.phase, assigneeId: item.assigneeId, executionMode: item.executionMode, dueDate: item.dueDate };
        return <div className="flex items-center justify-center gap-2">
          <AddAssignmentModal projects={projects} modulesByProject={modulesByProject} members={members} phase={selectedPhase} onPhaseChange={(value) => onSelectPhase(value as AssignmentCategory)} assignment={assignment} />
          <AssignmentDeleteButton assignmentId={item.assignmentId} kind={item.kind} />
        </div>;
      },
    }),
  ];

  return <section className="ui-card overflow-hidden">
    <div role="tablist" aria-label="Assignment work phase" className="relative grid grid-cols-4 border-b border-line">
      {phases.map((phase) => {
        const active = phase.id === selectedPhase;
        const count = rows.filter((row) => row.category === phase.id).length;
        return <button key={phase.id} type="button" role="tab" aria-selected={active} aria-controls="assignment-phase-panel" onClick={() => onSelectPhase(phase.id)} className={`relative flex min-h-14 min-w-0 items-center justify-center gap-1.5 px-1.5 text-xs font-semibold transition-colors sm:min-h-16 sm:gap-2 sm:px-3 sm:text-sm ${active ? "text-brand" : "text-muted hover:text-ink"}`}>
          {phase.label}<span className={`rounded-full px-1.5 py-0.5 text-[10px] ${active ? "bg-brand-soft text-brand" : "bg-surface-2 text-muted"}`}>{count}</span>
          <span aria-hidden="true" className={`absolute inset-x-0 bottom-0 h-0.5 origin-center bg-brand transition-transform duration-300 ease-out ${active ? "scale-x-100" : "scale-x-0"}`} />
        </button>;
      })}
    </div>

    <div id="assignment-phase-panel" role="tabpanel" aria-label={`${phases.find((phase) => phase.id === selectedPhase)?.label} assignments`} className="p-3 sm:p-4">
      {visibleRows.length === 0 ? <div className="grid min-h-52 place-items-center rounded-2xl border border-dashed border-line bg-surface-2/30 p-6 text-center">
        <div><span className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-brand-soft text-brand"><Layers3 className="h-5 w-5" aria-hidden="true" /></span><h2 className="mt-3 text-sm font-bold text-ink">No {phases.find((phase) => phase.id === selectedPhase)?.label.toLowerCase()} assignments</h2><p className="mt-1 text-xs text-muted">Assignments in this work phase will appear here.</p></div>
      </div> : <>
        <div className="hidden lg:block"><DataTable data={visibleRows} columns={columns} getRowId={(row) => row.key} getRowHref={(row) => row.href} getRowLabel={(row) => `Open assignment ${row.assignmentId}`} searchPlaceholder="Search assignment ID, project, module, or assignee..." emptyTitle="No assignments match" caption={`${selectedPhase.toLowerCase()} assignments`} centered bare /></div>
        <div className="grid gap-3 lg:hidden">{visibleRows.map((row) => <article key={row.key} className="rounded-2xl border border-line bg-surface p-4 text-center">
          <div className="flex flex-col items-center gap-2"><div className="min-w-0"><Link href={row.href} className="inline-flex items-center gap-1 font-mono text-sm font-bold text-brand no-underline hover:underline">#{row.publicId}<ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /></Link><p className="mt-1 text-xs text-muted">{row.projectName} <span className="font-mono">({row.projectCode})</span></p><p className="mt-1 text-xs text-ink">{row.moduleName ?? "Project level"}{row.moduleCode && <span className="ml-1 font-mono text-muted">({row.moduleCode})</span>}</p></div><StatusBadge value={row.status} label={formatStatus(row.status)} /></div>
          <p className="mt-2 text-xs font-medium text-muted">{assignmentExecutionModeLabels[row.executionMode]}</p>
          <p className="mt-1 text-xs text-muted">Due {row.dueDate ?? "date not set"}</p>
          <div className="mt-3 flex flex-col items-center border-t border-line pt-3"><p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted">Assigned to</p><p className="text-sm font-medium text-ink">{row.assigneeName}</p><p className="mt-0.5 text-xs text-muted">{row.assigneeDesignation}</p></div>
          <div className="mt-3 flex justify-center gap-2 border-t border-line pt-3">
            <AddAssignmentModal projects={projects} modulesByProject={modulesByProject} members={members} phase={selectedPhase} onPhaseChange={(value) => onSelectPhase(value as AssignmentCategory)} assignment={{ id: row.assignmentId, kind: row.kind, projectId: row.projectId, moduleId: row.moduleId, phase: row.phase, assigneeId: row.assigneeId, executionMode: row.executionMode, dueDate: row.dueDate }} />
            <AssignmentDeleteButton assignmentId={row.assignmentId} kind={row.kind} />
          </div>
        </article>)}</div>
      </>}
    </div>
  </section>;
}
