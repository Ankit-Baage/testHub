import Link from "next/link";
import { FolderKanban } from "lucide-react";
import { StatusBadge } from "../ui/StatusBadge";
import type { ProjectDashboardRow, ProjectStatusSlice } from "../../lib/data/dashboard";
import { ProjectsDonutChart } from "./ProjectsDonutChart";

function fmtDate(value: Date | null): string {
  return value ? value.toISOString().slice(0, 10) : "—";
}

function statusLabel(status: ProjectDashboardRow["progressStatus"]): string {
  if (status === "COMPLETED") return "Completed";
  if (status === "IN_PROGRESS") return "In progress";
  return "Not started";
}

export function ProjectsOverviewCard({
  projects,
  slices,
}: {
  projects: ProjectDashboardRow[];
  slices: ProjectStatusSlice[];
}) {
  return (
    <section className="ui-card overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-soft text-brand">
              <FolderKanban className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="font-semibold text-ink">Projects overview</h2>
          </div>
          <p className="mt-1 text-xs text-muted">Progress across your assigned projects.</p>
        </div>
        <Link href="/projects" className="ui-link shrink-0 text-sm font-semibold no-underline">View projects</Link>
      </div>

      <div className="space-y-5 p-5">
        <div className="min-w-0 rounded-2xl border border-line bg-surface-2/50 p-4">
          <ProjectsDonutChart slices={slices} total={projects.length} />
        </div>
        <div className="min-w-0">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-ink">Recent projects</p>
            <p className="text-xs text-muted">{projects.length} total</p>
          </div>
          {projects.length === 0 ? (
            <p className="text-sm text-muted">No projects assigned yet.</p>
          ) : (
            <div className="space-y-3">
              {projects.slice(0, 5).map((project) => (
                <Link key={project.id} href={`/projects/${project.id}`} className="block rounded-xl border border-line bg-surface px-4 py-3 no-underline transition hover:border-brand/30 hover:bg-brand-soft/20">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">{project.name}</p>
                      <p className="mt-0.5 text-xs text-muted"><span className="font-mono">{project.code}</span><span className="mx-1.5 text-line">•</span>Assigned {fmtDate(project.assignedAt ?? project.createdAt)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold tabular-nums text-ink">{project.completionPercent}%</span>
                      <StatusBadge value={project.progressStatus} label={statusLabel(project.progressStatus)} />
                    </div>
                  </div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full ${project.progressStatus === "COMPLETED" ? "bg-emerald-500" : project.progressStatus === "IN_PROGRESS" ? "bg-amber-500" : "bg-slate-300"}`} style={{ width: `${project.completionPercent}%` }} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
