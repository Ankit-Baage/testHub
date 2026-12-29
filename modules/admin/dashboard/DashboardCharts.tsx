import Link from "next/link";
import { Users } from "lucide-react";
import { Avatar } from "../../../components/ui/Avatar";
import type { TeamDashboardRow } from "../../../lib/data/dashboard";

export function TeamsOverviewCard({ teams }: { teams: TeamDashboardRow[] }) {
  const totalLeads = teams.length;
  const totalMembers = teams.reduce((sum, team) => sum + team.members.length, 0);
  return (
    <section className="ui-card overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-info-soft text-info"><Users className="h-4 w-4" aria-hidden="true" /></span>
            <h2 className="font-semibold text-ink">Teams overview</h2>
          </div>
          <p className="mt-1 text-xs text-muted">{totalLeads} tech lead{totalLeads === 1 ? "" : "s"} · {totalMembers} member{totalMembers === 1 ? "" : "s"}</p>
        </div>
        <Link href="/team" className="ui-link shrink-0 text-sm font-semibold no-underline">Manage team</Link>
      </div>
      {teams.length === 0 ? <p className="p-5 text-sm text-muted">No Tech Leads have been added yet.</p> : (
        <div className="space-y-3 p-4">
          {teams.map((team) => (
            <div key={team.lead.id} className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-line bg-surface-2/40 px-3 py-3 sm:px-4">
              <Link href={`/team/${team.lead.id}`} aria-label={`View ${team.lead.name}, ${team.lead.designation}`} className="group flex min-w-0 items-center gap-3 rounded-xl no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50">
                <Avatar name={team.lead.name} designation={team.lead.designation} size={40} status={team.lead.isActive ? "active" : "inactive"} title={`${team.lead.name} — ${team.lead.designation}`} />
                <span className="min-w-0"><span className="block truncate text-sm font-semibold text-ink group-hover:text-brand">{team.lead.name}</span><span className="block truncate text-xs text-muted">{team.lead.designation}</span></span>
              </Link>
              <div className="flex shrink-0 items-center" aria-label={`${team.members.length} team members`}>
                {team.members.length === 0 ? <span className="text-xs text-muted">No members</span> : <>
                  {team.members.slice(0, 3).map((member, index) => (
                    <div key={member.id} className="group relative" style={{ zIndex: 3 - index }}>
                      <Link href={`/team/${member.id}`} aria-label={`View ${member.name}, ${member.designation}`} title={`${member.name} — ${member.designation}`} className="block rounded-full ring-2 ring-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand" style={{ marginLeft: index === 0 ? 0 : -10 }}>
                        <Avatar name={member.name} designation={member.designation} size={32} status={member.isActive ? "active" : "inactive"} title={`${member.name} — ${member.designation}`} ringClassName="ring-surface" />
                      </Link>
                      <span role="tooltip" className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 w-max max-w-48 -translate-x-1/2 rounded-lg bg-slate-950 px-2.5 py-1.5 text-left text-[11px] text-white opacity-0 shadow-lg transition group-hover:opacity-100 group-focus-within:opacity-100"><span className="block font-semibold">{member.name}</span><span className="block text-white/70">{member.designation}</span></span>
                    </div>
                  ))}
                  {team.members.length > 3 && <details className="group/more relative" style={{ marginLeft: -10, zIndex: 0 }}>
                    <summary aria-label={`Show ${team.members.length - 3} more team members`} className="grid h-8 w-8 cursor-pointer list-none place-items-center rounded-full bg-brand-soft text-[10px] font-bold text-brand ring-2 ring-surface transition hover:bg-brand hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand [&::-webkit-details-marker]:hidden">+{team.members.length - 3}</summary>
                    <div className="absolute right-0 top-full z-30 mt-2 w-56 rounded-xl border border-line bg-surface p-2 shadow-xl shadow-slate-900/15">
                      <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted">More team members</p>
                      {team.members.slice(3).map((member) => <Link key={member.id} href={`/team/${member.id}`} className="flex items-center gap-2 rounded-lg px-2 py-2 no-underline transition hover:bg-brand-soft/50"><Avatar name={member.name} designation={member.designation} size={24} status={member.isActive ? "active" : "inactive"} title={`${member.name} — ${member.designation}`} /><span className="min-w-0"><span className="block truncate text-xs font-semibold text-ink">{member.name}</span><span className="block truncate text-[10px] text-muted">{member.designation}</span></span></Link>)}
                    </div>
                  </details>}
                </>}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
