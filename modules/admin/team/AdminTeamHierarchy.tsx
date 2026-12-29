import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Avatar } from "../../../components/ui/Avatar";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import type { TeamRecord, TeamUser } from "../../../lib/data/team";
import { TeamCreatePopover } from "./TeamCreatePopover";

type TeamPerson = TeamUser & { avatarUrl: string | null };

function memberGridClass(count: number): string {
  if (count <= 1) return "xl:grid-cols-1";
  if (count === 2) return "sm:grid-cols-2 xl:grid-cols-2";
  if (count === 3) return "sm:grid-cols-2 xl:grid-cols-3";
  return "sm:grid-cols-2 xl:grid-cols-4";
}

export function AdminTeamHierarchy({
  techLeads,
  members,
  teams,
}: {
  techLeads: TeamPerson[];
  members: TeamPerson[];
  teams: TeamRecord[];
}) {
  const teamNameByLead = new Map(teams.map((team) => [team.techLeadId, team.name]));
  return (
    <section aria-labelledby="team-hierarchy-heading" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="team-hierarchy-heading" className="text-lg font-bold text-ink">Engineering teams</h2>
          <p className="mt-1 text-sm text-muted">Select a person to view their profile and assigned project or module work.</p>
        </div>
        <TeamCreatePopover techLeads={techLeads} members={members} teams={teams} />
      </div>

      {techLeads.length === 0 ? (
        <div className="ui-card p-6 text-sm text-muted">No Tech Leads have been added yet.</div>
      ) : (
        <div className="space-y-8">
          {techLeads.map((lead) => {
            const leadMembers = members.filter((member) => member.teamLeadId === lead.id);
            const rows: TeamPerson[][] = [];
            for (let index = 0; index < leadMembers.length; index += 4) {
              rows.push(leadMembers.slice(index, index + 4));
            }

            return (
              <article key={lead.id} className="ui-card overflow-hidden bg-surface-2/60 p-4 sm:p-6">
                <h3 className="mb-4 text-center text-sm font-bold uppercase tracking-wide text-brand-navy">
                  {teamNameByLead.get(lead.id) ?? `${lead.name}'s team`}
                </h3>
                <Link
                  href={`/team/${lead.id}`}
                  aria-label={`View ${lead.name}, ${lead.designation || "Tech Lead"}`}
                  className="relative z-10 mx-auto flex w-full max-w-lg flex-col items-center rounded-3xl bg-brand-navy px-5 py-6 text-center no-underline shadow-lg shadow-brand-navy/10 transition hover:bg-brand-navy-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-4 sm:px-8 sm:py-7"
                >
                  <Avatar
                    src={lead.avatarUrl}
                    name={lead.name}
                    designation={lead.designation || "Tech Lead"}
                    size={64}
                    shape="circle"
                    status={lead.isActive ? "active" : "inactive"}
                    ringClassName="ring-brand-navy"
                  />
                  <span className="mt-3 flex flex-wrap items-center justify-center gap-2">
                    <span className="text-lg font-bold text-white">{lead.name}</span>
                    <StatusBadge value={lead.isActive ? "ACTIVE" : "INACTIVE"} />
                  </span>
                  <span className="mt-1 text-sm text-white/75">{lead.designation || "Tech Lead"}</span>
                  <span className="mt-2 break-all text-sm text-white underline decoration-white/40 underline-offset-2">{lead.email}</span>
                </Link>

                {leadMembers.length === 0 ? (
                  <div className="relative mx-auto mt-8 max-w-lg border-t border-brand-sky/60 pt-6 text-center text-sm text-muted">
                    This Tech Lead does not have team members yet.
                  </div>
                ) : (
                  <div className="relative mx-auto max-w-7xl pb-1 pt-8">
                    <div aria-hidden="true" className="absolute bottom-0 left-1/2 top-0 z-0 w-px -translate-x-1/2 bg-brand-sky/80" />
                    {rows.map((row, rowIndex) => {
                      const horizontalInset = `${50 / row.length}%`;
                      return (
                        <div key={`${lead.id}-row-${rowIndex}`} className="relative mb-6 pt-8 last:mb-0">
                          <div
                            aria-hidden="true"
                            className="absolute left-0 right-0 top-0 hidden h-px bg-brand-sky/80 xl:block"
                            style={{ left: horizontalInset, right: horizontalInset }}
                          />
                          <div className={`relative z-10 grid grid-cols-1 gap-3 ${memberGridClass(row.length)}`}>
                            {row.map((member) => (
                              <Link
                                key={member.id}
                                href={`/team/${member.id}`}
                                aria-label={`View ${member.name}, ${member.designation || member.role}`}
                                className="group relative flex min-h-52 flex-col items-center justify-center rounded-3xl border border-line bg-surface px-4 py-6 text-center no-underline shadow-sm transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 xl:before:absolute xl:before:bottom-full xl:before:left-1/2 xl:before:h-8 xl:before:w-px xl:before:bg-brand-sky/80"
                              >
                                <Avatar
                                  src={member.avatarUrl}
                                  name={member.name}
                                  designation={member.designation || member.role}
                                  size={64}
                                  shape="circle"
                                  status={member.isActive ? "active" : "inactive"}
                                  ringClassName="ring-white"
                                />
                                <span className="mt-3 flex items-center gap-1.5 text-base font-bold text-ink group-hover:text-brand">
                                  {member.name}
                                  <ArrowUpRight className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" aria-hidden="true" />
                                </span>
                                <span className="mt-1 text-sm text-muted">{member.designation || member.role}</span>
                                <span className="mt-2 max-w-full break-all text-xs text-ink underline decoration-line underline-offset-2">{member.email}</span>
                                <span className="mt-3"><StatusBadge value={member.isActive ? "ACTIVE" : "INACTIVE"} /></span>
                              </Link>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
