import { Suspense } from "react";
import { Users } from "lucide-react";
import { PageHeader } from "../../../components/ui/PageHeader";
import { ConnectivityFallback } from "../../../components/ui/ConnectivityFallback";
import { Avatar, AvatarStack } from "../../../components/ui/Avatar";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { requireAdmin } from "../../../lib/auth/session";
import { getUserProfileById } from "../../../lib/auth/users";
import { avatarUrlForUser } from "../../../lib/data/avatar-paths";
import { listTesters } from "../../../lib/data/team";
import { ActionForm } from "../../../components/ui/ActionForm";
import { createTesterAction } from "../../../features/team/actions";
import { TeamTable } from "../../../features/team/TeamTable";

export const metadata = { title: "Team — TestHub" };

async function TeamContent() {
  const admin = await requireAdmin();
  const [testers, adminProfile] = await Promise.all([
    listTesters(),
    getUserProfileById(admin.id),
  ]);
  const activeTesters = testers.filter((t) => t.isActive);
  const leadName = adminProfile?.name ?? admin.name ?? admin.email;
  const leadAvatar = adminProfile
    ? avatarUrlForUser(adminProfile.id, adminProfile.avatarPath, adminProfile.updatedAt)
    : null;

  return (
    <>
      <section className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="ui-card p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-muted">Tech Lead</p>
              <div className="mt-3 flex items-center gap-4">
                <Avatar src={leadAvatar} name={leadName} size={64} status="active" ringClassName="ring-surface" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-ink">{leadName}</h2>
                    <StatusBadge value="ACTIVE" />
                  </div>
                  <p className="mt-0.5 text-sm text-muted">{adminProfile?.designation || "Tech Lead"}</p>
                  <p className="mt-1 font-mono text-[11px] text-muted">ID #{String(admin.id).slice(0, 8)}</p>
                </div>
              </div>
            </div>
            <span className="ui-badge ui-badge-brand">Leadership</span>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            The Tech Lead manages projects, access, quality gates, and final review. Team members report into assigned projects and submit real test evidence.
          </p>
        </div>

        <div className="ui-card p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-muted">Team members</p>
              <h2 className="mt-1 text-lg font-bold text-ink">
                {activeTesters.length} active <span className="font-medium text-muted">/ {testers.length} total</span>
              </h2>
            </div>
            <AvatarStack
              people={activeTesters.map((t) => ({
                id: t.id,
                name: t.name,
                src: avatarUrlForUser(t.id, t.avatarPath, t.updatedAt),
                status: "active",
              }))}
              size={32}
              ringClassName="ring-surface"
            />
          </div>
          <div className="mt-5 space-y-3">
            {activeTesters.length === 0 ? (
              <p className="text-sm text-muted">No active team members yet. Add a tester below to get started.</p>
            ) : (
              activeTesters.slice(0, 4).map((t) => (
                <div key={t.id} className="flex items-center gap-3 rounded-xl border border-line bg-surface-2/60 px-3 py-2">
                  <Avatar
                    src={avatarUrlForUser(t.id, t.avatarPath, t.updatedAt)}
                    name={t.name}
                    size={32}
                    status="active"
                    ringClassName="ring-surface-2"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{t.name}</p>
                    <p className="truncate text-xs text-muted">{t.designation || "Tester"}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                    Active
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      <section className="ui-card p-6">
        <h2 className="text-sm font-semibold text-ink">Add team member</h2>
        <p className="mt-1 text-sm text-muted">Create a tester account. They sign in with the shared tester password and can update their own profile.</p>
        <ActionForm
          action={createTesterAction}
          submitLabel="Add team member"
          className="mt-4 space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="ui-label">Full name</span>
              <input name="name" required maxLength={120} placeholder="e.g. Alex Rivera" className="ui-input" />
            </label>
            <label className="block text-sm">
              <span className="ui-label">Email</span>
              <input name="email" type="email" required maxLength={254} placeholder="alex@company.com" className="ui-input" />
            </label>
          </div>
        </ActionForm>
      </section>

      <div className="animate-enter space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-ink">All team members</h2>
            <p className="mt-0.5 text-sm text-muted">Active members show a live status indicator. Manage access and review their reports.</p>
          </div>
          <span className="ui-badge ui-badge-neutral">{testers.length} members</span>
        </div>
        <TeamTable
          rows={testers.map((tester) => ({
            id: tester.id,
            name: tester.name,
            email: tester.email,
            avatarUrl: avatarUrlForUser(tester.id, tester.avatarPath, tester.updatedAt),
            designation: tester.designation || "",
            yearOfJoining: tester.yearOfJoining,
            isActive: tester.isActive,
            lastLoginAt: tester.lastLoginAt ? tester.lastLoginAt.toISOString().slice(0, 10) : "—",
          }))}
        />
      </div>
    </>
  );
}

export default function TeamPage() {
  return (
    <main className="space-y-6">
      <PageHeader
        title="Team"
        description="Tech Lead and team members. Manage access, see who's active, and keep QA ownership clear."
        icon={Users}
      />
      <Suspense fallback={<ConnectivityFallback variant="table" rows={5} cols={7} />}>
        <TeamContent />
      </Suspense>
    </main>
  );
}
