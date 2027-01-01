"use client";

import Link from "next/link";
import { ArrowUpRight, FolderKanban } from "lucide-react";
import { createUiColumnHelper, DataTable, type UiColumnDef } from "../../../components/ui/DataTable";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { formatStatus } from "../../../lib/data/types";
import { ProjectDeleteButton } from "./ProjectDeleteButton";
import { ProjectEditModal } from "./ProjectEditModal";
import type { ProjectOverviewRow } from "../../shared/projects/ProjectsOverviewTable";

const column = createUiColumnHelper<ProjectOverviewRow>();

function projectStatus(project: ProjectOverviewRow): string {
  if (project.completionPercent >= 100) return "APPROVED";
  if (project.startedAssignments > 0) return "IN_PROGRESS";
  return "NOT_STARTED";
}

function completionLabel(project: ProjectOverviewRow): string {
  if (project.completionPercent >= 100) return "Completed";
  if (project.startedAssignments > 0) return "In progress";
  return "Not started";
}

export function TechLeadProjectsOverviewTable({ projects }: { projects: ProjectOverviewRow[] }) {
  const columns: UiColumnDef<ProjectOverviewRow>[] = [
    column.accessor((project) => project.id, { id: "id", header: "ID", cell: ({ row }) => <span className="font-mono text-xs text-muted">#{row.original.id}</span> }),
    column.accessor((project) => `${project.name} ${project.code}`, { id: "project", header: "Project", cell: ({ row }) => <div className="min-w-36 text-center"><Link href={`/projects/${row.original.id}`} className="font-semibold text-ink no-underline hover:text-brand">{row.original.name}</Link><p className="mt-1 font-mono text-[11px] text-muted">{row.original.code}</p></div> }),
    column.accessor("completionPercent", { header: "Progress", cell: ({ row }) => <div className="min-w-32"><div className="flex items-center justify-center gap-2"><span className="text-xs font-semibold tabular-nums text-ink">{row.original.completionPercent}%</span><StatusBadge value={projectStatus(row.original)} label={completionLabel(row.original)} /></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${row.original.completionPercent >= 100 ? "bg-emerald-500" : row.original.completionPercent > 0 ? "bg-amber-500" : "bg-slate-300"}`} style={{ width: `${row.original.completionPercent}%` }} /></div></div> }),
    column.accessor("assignedAt", { header: "Assigned date", cell: ({ row }) => <span className="text-sm text-muted">{row.original.assignedAt || "—"}</span> }),
    column.display({ id: "actions", header: "Actions", enableSorting: false, enableGlobalFilter: false, cell: ({ row }) => <div className="flex items-center justify-center gap-2"><ProjectEditModal project={row.original} /><ProjectDeleteButton projectId={row.original.id} projectName={row.original.name} /></div> }),
  ];

  return <div className="space-y-3">
    <div className="hidden md:block"><DataTable data={projects} columns={columns} getRowId={(project) => String(project.id)} getRowHref={(project) => `/projects/${project.id}`} getRowLabel={(project) => `Open project ${project.name}`} searchPlaceholder="Search projects by name or code..." emptyTitle="No projects to show" emptyDescription="Projects you own will appear here." caption="My projects" centered bare /></div>
    <div className="grid gap-3 md:hidden">{projects.length === 0 ? <div className="ui-card p-5 text-sm text-muted">No projects to show.</div> : projects.map((project) => <article key={project.id} className="ui-card overflow-hidden">
      <Link href={`/projects/${project.id}`} className="block p-4 no-underline hover:bg-brand-soft/10"><div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><FolderKanban className="h-4 w-4" aria-hidden="true" /></span><div className="min-w-0"><p className="truncate text-sm font-semibold text-ink">{project.name}</p><p className="font-mono text-xs text-muted">{project.code}</p></div></div><span className="font-mono text-xs text-muted">#{project.id}</span></div><div className="mt-4 flex items-center justify-between gap-2"><StatusBadge value={projectStatus(project)} label={completionLabel(project)} /><span className="text-xs font-semibold tabular-nums text-ink">{project.completionPercent}%</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${project.completionPercent >= 100 ? "bg-emerald-500" : project.completionPercent > 0 ? "bg-amber-500" : "bg-slate-300"}`} style={{ width: `${project.completionPercent}%` }} /></div><p className="mt-3 text-xs text-muted">Assigned {project.assignedAt || "—"}</p><span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand">Open project <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /></span></Link>
      <div className="flex justify-end gap-2 border-t border-line px-4 py-3"><ProjectEditModal project={project} /><ProjectDeleteButton projectId={project.id} projectName={project.name} /></div>
    </article>)}</div>
  </div>;
}
