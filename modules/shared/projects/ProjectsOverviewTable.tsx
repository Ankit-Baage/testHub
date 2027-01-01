"use client";

import Link from "next/link";
import { FolderKanban } from "lucide-react";
import { createUiColumnHelper, DataTable, type UiColumnDef } from "../../../components/ui/DataTable";
import { StatusBadge } from "../../../components/ui/StatusBadge";

export type ProjectOverviewRow = {
  id: number;
  name: string;
  code: string;
  status: string;
  assignedAt: string;
  techLeadNames: string[];
  startedAssignments: number;
  completionPercent: number;
  description: string | null;
  sourceType: string | null;
  sourceLocation: string | null;
};

function progressStatus(row: ProjectOverviewRow): string {
  if (row.completionPercent >= 100) return "APPROVED";
  if (row.startedAssignments > 0) return "IN_PROGRESS";
  return "NOT_STARTED";
}

function progressLabel(row: ProjectOverviewRow): string {
  if (row.completionPercent >= 100) return "Completed";
  if (row.startedAssignments > 0) return "In progress";
  return "Not started";
}

const helper = createUiColumnHelper<ProjectOverviewRow>();

function projectColumns(): UiColumnDef<ProjectOverviewRow>[] {
  const result: UiColumnDef<ProjectOverviewRow>[] = [
  helper.accessor("id", {
    header: "ID",
    cell: (info) => <span className="font-mono text-xs text-muted">#{info.getValue()}</span>,
  }),
  helper.accessor("name", {
    header: "Name",
    cell: (info) => {
      const row = info.row.original;
      return (
        <div className="min-w-0">
          <Link href={`/projects/${row.id}`} className="font-semibold text-ink no-underline transition-colors hover:text-brand">
            {row.name}
          </Link>
          <div className="mt-1 font-mono text-[11px] text-muted">{row.code}</div>
        </div>
      );
    },
  }),
  ];

  result.push(helper.accessor("techLeadNames", {
    header: "Team Lead",
    enableSorting: false,
    cell: (info) => {
      const names = info.getValue();
      if (!names || names.length === 0) return <span className="text-muted">Unassigned</span>;
      return <span className="text-sm text-ink">{names.join(", ")}</span>;
    },
  }));

  result.push(
  helper.accessor("completionPercent", {
    header: "% Completion",
    cell: (info) => {
      const row = info.row.original;
      const pct = info.getValue();
      const bar = pct >= 100 ? "bg-emerald-500" : pct > 0 ? "bg-amber-500" : "bg-slate-300";
      return (
        <div className="min-w-[140px]">
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold tabular-nums text-ink">{pct}%</span>
            <StatusBadge value={progressStatus(row)} label={progressLabel(row)} />
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div className={`h-full rounded-full ${bar}`} style={{ width: `${pct}%` }} />
          </div>
        </div>
      );
    },
  }),
  helper.accessor("assignedAt", {
    header: "Assigned date",
    cell: (info) => <span className="text-muted">{info.getValue() || "—"}</span>,
  }),
  );

  return result;
}

export function ProjectsOverviewTable({ projects }: { projects: ProjectOverviewRow[] }) {
  const columns = projectColumns();
  return (
    <div className="space-y-4">
      <div className="hidden md:block">
        <DataTable
          data={projects}
          columns={columns}
          getRowId={(row) => String(row.id)}
          searchPlaceholder="Search projects by name, code, or team lead..."
          emptyTitle="No projects to show"
          emptyDescription="Projects assigned to you will appear here."
          caption="Projects overview"
          enableSearch={projects.length > 0}
        />
      </div>

      <div className="grid gap-3 md:hidden">
        {projects.length === 0 ? (
          <div className="ui-card p-5 text-sm text-muted">No projects to show.</div>
        ) : (
          projects.map((project) => {
            const pct = project.completionPercent;
            const bar = pct >= 100 ? "bg-emerald-500" : pct > 0 ? "bg-amber-500" : "bg-slate-300";
            return (
              <article key={project.id} className="ui-card overflow-hidden transition hover:border-brand/30">
                <Link href={`/projects/${project.id}`} className="block p-4 no-underline hover:bg-brand-soft/10">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
                        <FolderKanban className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">{project.name}</p>
                        <p className="font-mono text-[11px] text-muted">{project.code}</p>
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-xs text-muted">#{project.id}</span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <p className="font-semibold uppercase tracking-wider text-muted">Team Lead</p>
                    <p className="mt-1 text-sm text-ink">{project.techLeadNames.length ? project.techLeadNames.join(", ") : "Unassigned"}</p>
                  </div>
                  <div>
                    <p className="font-semibold uppercase tracking-wider text-muted">Assigned date</p>
                    <p className="mt-1 text-sm text-ink">{project.assignedAt || "—"}</p>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold tabular-nums text-ink">{pct}% complete</span>
                    <StatusBadge value={progressStatus(project)} label={progressLabel(project)} />
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full ${bar}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
                </Link>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
