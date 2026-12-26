import Link from "next/link";
import { Suspense } from "react";
import { LogOut, Settings2 } from "lucide-react";
import { AppShell } from "../../components/shell/AppShell";
import { SidebarNavGroups } from "../../components/shell/SidebarNavGroups";
import { Avatar } from "../../components/ui/Avatar";
import { isAdmin } from "../../config/auth";
import { roleBadgeLabel, roleLabel } from "../../lib/auth/role-labels";
import { requireUser } from "../../lib/auth/session";
import { getUserProfileById } from "../../lib/auth/users";
import { avatarUrlForUser } from "../../lib/data/avatar-paths";
import { signOutAction } from "../../features/auth/actions";

async function SidebarNavSlot() {
  const user = await requireUser();
  return <SidebarNavGroups isAdmin={isAdmin(user.role)} />;
}

async function SidebarFooterSlot() {
  const sessionUser = await requireUser();
  const profile = await getUserProfileById(sessionUser.id);
  const name = profile?.name ?? sessionUser.name ?? sessionUser.email;
  const designation = profile?.designation || roleLabel(sessionUser.role);
  const avatarUrl = profile
    ? avatarUrlForUser(profile.id, profile.avatarPath, profile.updatedAt)
    : null;

  return (
    <div className="rounded-2xl border border-line bg-surface-2 p-2.5">
      <Link
        href="/profile"
        className="group flex items-center gap-2.5 rounded-xl p-1.5 no-underline transition hover:bg-surface"
      >
        <Avatar src={avatarUrl} name={name} size="sm" status="active" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-semibold text-ink group-hover:text-brand">
            {name}
          </div>
          <div className="truncate text-[11px] text-muted">
            {designation}
          </div>
        </div>
        <Settings2 className="h-3.5 w-3.5 shrink-0 text-muted transition group-hover:text-brand" aria-hidden="true" />
      </Link>

      <div className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-2 px-1">
        <span className="ui-badge ui-badge-brand">{roleBadgeLabel(sessionUser.role)}</span>
        <form action={signOutAction}>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-muted transition hover:bg-danger-soft hover:text-danger"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}

async function TopbarUserSlot() {
  const sessionUser = await requireUser();
  const profile = await getUserProfileById(sessionUser.id);
  const name = profile?.name ?? sessionUser.name ?? sessionUser.email;
  const avatarUrl = profile
    ? avatarUrlForUser(profile.id, profile.avatarPath, profile.updatedAt)
    : null;
  const shortHash = sessionUser.id ? `#${String(sessionUser.id).slice(0, 6)}` : "";

  return (
    <Link
      href="/profile"
      className="group flex items-center gap-2.5 rounded-xl border border-line bg-surface px-2.5 py-1.5 no-underline shadow-2xs transition hover:border-brand/50 hover:bg-soft/40"
      aria-label="Open my profile"
    >
      <Avatar src={avatarUrl} name={name} size={32} status="active" ringClassName="ring-surface" />
      <span className="hidden min-w-0 md:block">
        <span className="block max-w-[140px] truncate text-xs font-semibold text-ink group-hover:text-brand">
          {name}
        </span>
        <span className="block text-[10px] font-medium text-muted">
          {roleLabel(sessionUser.role)}{shortHash ? ` · ${shortHash}` : ""}
        </span>
      </span>
      <span className="ui-badge ui-badge-brand hidden sm:inline-flex">
        {roleBadgeLabel(sessionUser.role)}
      </span>
    </Link>
  );
}

function SidebarNavSkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      {[3, 5, 2].map((count, groupIndex) => (
        <div key={groupIndex} className="space-y-2">
          <div className="mx-3 h-2.5 w-16 animate-pulse rounded bg-line/70" />
          {Array.from({ length: count }).map((_, i) => (
            <div key={i} className="mx-1 h-9 animate-pulse rounded-xl bg-surface-2" />
          ))}
        </div>
      ))}
    </div>
  );
}

function SidebarFooterSkeleton() {
  return <div className="h-24 animate-pulse rounded-2xl bg-surface-2" aria-hidden="true" />;
}

function TopbarUserSkeleton() {
  return <div className="h-9 w-28 animate-pulse rounded-xl bg-surface-2" aria-hidden="true" />;
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell
      sidebarNav={
        <Suspense fallback={<SidebarNavSkeleton />}>
          <SidebarNavSlot />
        </Suspense>
      }
      sidebarFooter={
        <Suspense fallback={<SidebarFooterSkeleton />}>
          <SidebarFooterSlot />
        </Suspense>
      }
      topbarUser={
        <Suspense fallback={<TopbarUserSkeleton />}>
          <TopbarUserSlot />
        </Suspense>
      }
    >
      <Suspense
        fallback={
          <div className="space-y-6" aria-hidden="true">
            <div className="ui-skeleton h-28" />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="ui-skeleton h-24" />
              <div className="ui-skeleton h-24" />
              <div className="ui-skeleton h-24" />
              <div className="ui-skeleton h-24" />
            </div>
          </div>
        }
      >
        {children}
      </Suspense>
    </AppShell>
  );
}
