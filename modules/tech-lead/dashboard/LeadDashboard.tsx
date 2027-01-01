import Link from "next/link";
import { Users } from "lucide-react";
import { Avatar } from "../../../components/ui/Avatar";
import { ProjectsOverviewCard } from "../../../components/dashboard/ProjectsOverviewCard";
import type { SessionUser } from "../../../lib/auth/session";
import { getUserProfileById } from "../../../lib/auth/users";
import { getDashboardProjects, projectStatusSlices } from "../../../lib/data/dashboard";
import { listTeamMembersForLead } from "../../../lib/data/team";
import { avatarUrlForUser } from "../../../lib/data/avatar-paths";
import { roleLabel } from "../../../lib/auth/role-labels";

export async function LeadDashboard({ user }: { user: SessionUser }) {
  const [profile, projects, members] = await Promise.all([
    getUserProfileById(user.id),
    getDashboardProjects(user),
    listTeamMembersForLead(user.id),
  ]);
  const displayName = profile?.name?.trim() || user.name?.trim() || user.email;
  const slices = projectStatusSlices(projects);
  const activeMembers = members.filter((member) => member.isActive);

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-brand-navy-deep via-brand-navy to-brand-night px-5 py-6 text-white shadow-xl shadow-brand-navy-deep/15 sm:px-7">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-brand/25 blur-3xl" />
        <h1 className="relative text-xl font-bold tracking-tight sm:text-2xl">Welcome back, {displayName}</h1>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <ProjectsOverviewCard projects={projects} slices={slices} />
        <section className="ui-card overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-info-soft text-info"><Users className="h-4 w-4" aria-hidden="true" /></span>
                <h2 className="font-semibold text-ink">Your team</h2>
              </div>
              <p className="mt-1 text-xs text-muted">{activeMembers.length} active · {members.length} total members</p>
            </div>
            <Link href="/team" className="ui-link shrink-0 text-sm font-semibold no-underline">View team</Link>
          </div>
          {members.length === 0 ? (
            <p className="p-5 text-sm text-muted">Your team members will appear here once they’re assigned to you.</p>
          ) : (
            <div className="space-y-4 p-5">
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">Team members</p>
                  <p className="mt-1 text-xs text-muted">Hover or focus an avatar for details.</p>
                </div>
                <div className="flex shrink-0 items-center" aria-label={`${members.length} team members`}>
                  {members.slice(0, 3).map((member, index) => {
                    const designation = member.designation || roleLabel(member.role);
                    return (
                      <div key={member.id} className="group relative" style={{ zIndex: 3 - index }}>
                        <Link href={`/team/${member.id}`} aria-label={`View ${member.name}, ${designation}`} className="block rounded-full ring-2 ring-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand" style={{ marginLeft: index === 0 ? 0 : -10 }}>
                          <Avatar src={avatarUrlForUser(member.id, member.avatarPath, member.updatedAt)} name={member.name} designation={designation} size={40} status={member.isActive ? "active" : "inactive"} title={`${member.name} — ${designation}`} ringClassName="ring-surface" />
                        </Link>
                        <span role="tooltip" className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 w-max max-w-48 -translate-x-1/2 rounded-lg bg-slate-950 px-2.5 py-1.5 text-left text-[11px] text-white opacity-0 shadow-lg transition group-hover:opacity-100 group-focus-within:opacity-100">
                          <span className="block font-semibold">{member.name}</span>
                          <span className="block text-white/70">{designation}</span>
                        </span>
                      </div>
                    );
                  })}
                  {members.length > 3 && (
                    <details className="group/more relative" style={{ marginLeft: -10, zIndex: 0 }}>
                      <summary aria-label={`Show ${members.length - 3} more team members`} className="grid h-10 w-10 cursor-pointer list-none place-items-center rounded-full bg-brand-soft text-xs font-bold text-brand ring-2 ring-surface transition hover:bg-brand hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand [&::-webkit-details-marker]:hidden">+{members.length - 3}</summary>
                      <div className="absolute right-0 top-full z-30 mt-2 w-56 rounded-xl border border-line bg-surface p-2 shadow-xl shadow-slate-900/15">
                        <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted">More team members</p>
                        {members.slice(3).map((member) => {
                          const designation = member.designation || roleLabel(member.role);
                          return <Link key={member.id} href={`/team/${member.id}`} className="flex items-center gap-2 rounded-lg px-2 py-2 no-underline transition hover:bg-brand-soft/50">
                            <Avatar src={avatarUrlForUser(member.id, member.avatarPath, member.updatedAt)} name={member.name} designation={designation} size={24} status={member.isActive ? "active" : "inactive"} title={`${member.name} — ${designation}`} />
                            <span className="min-w-0"><span className="block truncate text-xs font-semibold text-ink">{member.name}</span><span className="block truncate text-[10px] text-muted">{designation}</span></span>
                          </Link>;
                        })}
                      </div>
                    </details>
                  )}
                </div>
              </div>
              <div className="space-y-2 border-t border-line pt-4">
                {members.map((member) => {
                  const designation = member.designation || roleLabel(member.role);
                  return (
                    <Link key={member.id} href={`/team/${member.id}`} className="group flex items-center gap-3 rounded-xl px-2 py-2 no-underline transition hover:bg-brand-soft/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50">
                      <Avatar src={avatarUrlForUser(member.id, member.avatarPath, member.updatedAt)} name={member.name} designation={designation} size={32} status={member.isActive ? "active" : "inactive"} title={`${member.name} — ${designation}`} ringClassName="ring-surface" />
                      <span className="min-w-0"><span className="block truncate text-sm font-semibold text-ink group-hover:text-brand">{member.name}</span><span className="block truncate text-xs text-muted">{designation}</span></span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
