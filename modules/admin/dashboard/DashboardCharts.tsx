import Link from "next/link";
import { FolderKanban, Users } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { ProjectDashboardRow, TeamDashboardRow } from "@/lib/data/dashboard";
import { ProjectsDonutChart } from "./ProjectsDonutChart";

function fmtDate(value: Date | null): string {
  if (!value) return "—";
  return value.toISOString().slice(0, 10);
}

function statusForProgress(status: ProjectDashboardRow["progressStatus"]): string {
  if (status === "COMPLETED") return "APPROVED";
  if (status === "IN_PROGRESS") return "IN_PROGRESS";
  return "NOT_STARTED";
}

export function ProjectsOverviewCard({
  projects,
  slices,
}: {
  projects: ProjectDashboardRow[];
  slices: { status: "COMPLETED" | "IN_PROGRESS" | "NOT_STARTED"; label: string; count: number }[];
}) {
  const recent = projects.slice(0, 5);
  return (
    <section className="ui-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-soft text-brand">
              <FolderKanban className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="font-semibold text-ink">Projects overview</h2>
          </div>
          <p className="mt-1 text-xs text-muted">Completion is based on approved module assignments.</p>
        </div>
        <Link href="/projects" className="ui-btn ui-btn-primary ui-btn-sm no-underline">
          View projects
        </Link>
      </div>

      <div className="grid gap-6 p-5 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <div className="rounded-2xl border border-line bg-surface-2/50 p-4">
          <ProjectsDonutChart slices={slices} total={projects.length} />
        </div>

        <div className="min-w-0">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-ink">Recent projects</p>
            <p className="text-xs text-muted">{projects.length} total</p>
          </div>
          {recent.length === 0 ? (
            <p className="text-sm text-muted">No projects yet.</p>
          ) : (
            <div className="space-y-3">
              {recent.map((project) => (
                <Link
                  key={project.id}
                  href={`/projects/${project.id}`}
                  className="block rounded-xl border border-line bg-surface px-4 py-3 no-underline transition hover:border-brand/30 hover:bg-brand-soft/20"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">{project.name}</p>
                      <p className="mt-0.5 text-xs text-muted">
                        <span className="font-mono">{project.code}</span>
                        <span className="mx-1.5 text-line">•</span>
                        Assigned {fmtDate(project.assignedAt ?? project.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold tabular-nums text-ink">{project.completionPercent}%</span>
                      <StatusBadge value={statusForProgress(project.progressStatus)} label={project.progressStatus === "NOT_STARTED" ? "Not started" : project.progressStatus === "IN_PROGRESS" ? "In progress" : "Completed"} />
                    </div>
                  </div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={project.progressStatus === "COMPLETED" ? "h-full rounded-full bg-emerald-500" : project.progressStatus === "IN_PROGRESS" ? "h-full rounded-full bg-amber-500" : "h-full rounded-full bg-slate-300"}
                      style={{ width: `${project.totalAssignments === 0 ? 0 : project.completionPercent}%` }}
                    />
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

export function TeamsOverviewCard({ teams }: { teams: TeamDashboardRow[] }) {
  const totalLeads = teams.length;
  const totalMembers = teams.reduce((sum, team) => sum + team.members.length, 0);
  return (
    <section className="ui-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-info-soft text-info">
              <Users className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="font-semibold text-ink">Teams overview</h2>
          </div>
          <p className="mt-1 text-xs text-muted">
            {totalLeads} tech lead{totalLeads === 1 ? "" : "s"} · {totalMembers} member{totalMembers === 1 ? "" : "s"}
          </p>
        </div>
        <Link href="/team" className="ui-link text-xs">Manage team</Link>
      </div>

      {teams.length === 0 ? (
        <p className="p-5 text-sm text-muted">No Tech Leads have been added yet.</p>
      ) : (
        <div className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
          {teams.map((team) => (
            <div key={team.lead.id} className="rounded-2xl border border-line bg-surface-2/40 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar
                    name={team.lead.name}
                    designation={team.lead.designation}
                    size={40}
                    status={team.lead.isActive ? "active" : "inactive"}
                    title={`${team.lead.name} — ${team.lead.designation}`}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{team.lead.name}</p>
                    <p className="truncate text-xs text-muted">{team.lead.designation}</p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-semibold text-brand">
                  {team.members.length} member{team.members.length === 1 ? "" : "s"}
                </span>
              </div>

              <div className="mt-4">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Members</p>
                {team.members.length === 0 ? (
                  <p className="text-xs text-muted">No members assigned.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {team.members.map((member) => (
                      <div key={member.id} className="group relative">
                        <Avatar
                          name={member.name}
                          designation={member.designation}
                          size={32}
                          status={member.isActive ? "active" : "inactive"}
                          title={`${member.name} — ${member.designation}`}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {team.members.slice(0, 4).map((member) => (
                  <span key={member.id} className="inline-flex max-w-full items-center rounded-full border border-line bg-surface px-2 py-1 text-[11px] text-muted" title={`${member.name} — ${member.designation}`}>
                    <span className="truncate">{member.name}</span>
                  </span>
                ))}
                {team.members.length > 4 && (
                  <span className="inline-flex items-center rounded-full border border-line bg-surface px-2 py-1 text-[11px] font-medium text-muted">
                    +{team.members.length - 4} more
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
