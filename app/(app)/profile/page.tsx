import Link from "next/link";
import { Suspense } from "react";
import { Briefcase, CalendarDays, Mail, ShieldCheck, UserRound } from "lucide-react";
import { Avatar } from "../../../components/ui/Avatar";
import { PageHeader } from "../../../components/ui/PageHeader";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { requireUser } from "../../../lib/auth/session";
import { getUserProfileById } from "../../../lib/auth/users";
import { avatarUrlForUser } from "../../../lib/data/avatar-paths";
import { roleLabel } from "../../../lib/auth/role-labels";
import { ProfileForm } from "../../../features/profile/ProfileForm";
import { ChangePasswordForm } from "../../../features/profile/ChangePasswordForm";

export const metadata = { title: "Profile — DevCrew" };

function formatDate(value: Date | null): string {
  if (!value) return "—";
  return value.toISOString().slice(0, 10);
}

async function ProfileContent() {
  const sessionUser = await requireUser();
  const profile = await getUserProfileById(sessionUser.id);
  if (!profile) {
    return (
      <section className="ui-card p-6">
        <p className="text-sm text-danger">Unable to load your profile record.</p>
      </section>
    );
  }

  const avatarUrl = avatarUrlForUser(profile.id, profile.avatarPath, profile.updatedAt);

  const completedFields = [
    Boolean(profile.name.trim()),
    Boolean(profile.avatarPath),
    Boolean(profile.designation.trim()),
    Boolean(profile.yearOfJoining),
  ].filter(Boolean).length;
  const completenessPct = Math.round((completedFields / 4) * 100);

  return (
    <div className="grid gap-6 xl:grid-cols-12">
      {/* Left summary card */}
      <aside className="space-y-6 xl:col-span-4">
        <section className="ui-card overflow-hidden">
          <div className="h-20 bg-gradient-to-br from-brand via-indigo-600 to-accent" />
          <div className="px-6 pb-6">
            <div className="-mt-10 mb-4 flex items-end justify-between gap-3">
              <Avatar src={avatarUrl} name={profile.name} designation={profile.designation || roleLabel(sessionUser.role)} size="xl" className="ring-4 ring-surface" />
              <StatusBadge value={profile.isActive ? "ACTIVE" : "INACTIVE"} />
            </div>

            <h2 className="text-lg font-bold tracking-tight text-ink">{profile.name}</h2>
            <p className="mt-0.5 text-sm font-medium text-brand">
              {profile.designation || "No designation set"}
            </p>

            <div className="mt-5 space-y-2.5 border-t border-line pt-4 text-sm">
              <div className="flex items-center gap-2.5 text-muted">
                <Mail className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                <span className="truncate">{profile.email}</span>
              </div>
              <div className="flex items-center gap-2.5 text-muted">
                <ShieldCheck className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                <span className="capitalize">{profile.role} account</span>
              </div>
              <div className="flex items-center gap-2.5 text-muted">
                <Briefcase className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                <span>{profile.designation || "Add your role title"}</span>
              </div>
              <div className="flex items-center gap-2.5 text-muted">
                <CalendarDays className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                <span>
                  {profile.yearOfJoining
                    ? `Joined in ${profile.yearOfJoining}`
                    : "Year of joining not set"}
                </span>
              </div>
            </div>

            {/* Completeness bar */}
            <div className="mt-5 rounded-xl border border-line bg-surface-2 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-ink">Profile completeness</span>
                <span className="font-bold text-brand tabular-nums">{completenessPct}%</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-line/70">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-brand to-accent transition-all duration-300"
                  style={{ width: `${completenessPct}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-muted">
                {completedFields}/4 fields completed (photo, full name, designation, joining year).
              </p>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-line bg-surface-2 p-3">
                <div className="text-muted">Created</div>
                <div className="mt-1 font-semibold text-ink tabular-nums">
                  {formatDate(profile.createdAt)}
                </div>
              </div>
              <div className="rounded-xl border border-line bg-surface-2 p-3">
                <div className="text-muted">Last login</div>
                <div className="mt-1 font-semibold text-ink tabular-nums">
                  {formatDate(profile.lastLoginAt)}
                </div>
              </div>
            </div>

            <div className="mt-4">
              <Link
                href={`/team/${profile.id}`}
                className="ui-btn-secondary w-full justify-center text-xs"
              >
                View assignment history
              </Link>
            </div>
          </div>
        </section>
      </aside>

      {/* Right edit forms */}
      <div className="space-y-6 xl:col-span-8">
        <ProfileForm
          key={profile.updatedAt.toISOString()}
          initialName={profile.name}
          initialEmail={profile.email}
          initialDesignation={profile.designation}
          initialYearOfJoining={profile.yearOfJoining}
          initialAvatarUrl={avatarUrl}
          role={profile.role}
        />

        <ChangePasswordForm hasPersonalPassword={profile.hasPersonalPassword} />
      </div>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <main className="space-y-6">
      <PageHeader
        title="My profile"
        description="Manage your personal details, avatar photo, designation, joining year, and account password."
        icon={UserRound}
      />

      <Suspense
        fallback={
          <div className="grid gap-6 xl:grid-cols-12">
            <div className="ui-card h-96 animate-pulse xl:col-span-4" />
            <div className="ui-card h-96 animate-pulse xl:col-span-8" />
          </div>
        }
      >
        <ProfileContent />
      </Suspense>
    </main>
  );
}
