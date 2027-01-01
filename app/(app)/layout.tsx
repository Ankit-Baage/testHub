import Link from "next/link";
import { Suspense } from "react";
import { BookOpen, ChevronDown, LogOut, UserRound } from "lucide-react";
import { AppShell } from "../../components/shell/AppShell";
import { Avatar } from "../../components/ui/Avatar";
import { ClickOutsideDetails } from "../../components/ui/ClickOutsideDetails";
import { isAdmin, isTechLead } from "../../config/auth";
import { roleLabel } from "../../lib/auth/role-labels";
import { requireUser } from "../../lib/auth/session";
import { getUserProfileById } from "../../lib/auth/users";
import { avatarUrlForUser } from "../../lib/data/avatar-paths";
import { signOutAction } from "../../features/auth/actions";
import { roles } from "../../config/auth";
import { AdminSidebar } from "../../modules/admin/sidebar/AdminSidebar";
import { TechLeadSidebar } from "../../modules/tech-lead/sidebar/TechLeadSidebar";
import { TesterSidebar } from "../../modules/tester/sidebar/TesterSidebar";

async function SidebarNavSlot() {
  const user = await requireUser();
  if (isAdmin(user.role)) return <AdminSidebar />;
  if (isTechLead(user.role)) return <TechLeadSidebar />;
  if (user.role === roles.tester) return <TesterSidebar />;
  return <TesterSidebar />;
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
    <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-2.5">
      <Link
        href="/profile"
        className="group flex items-center gap-2.5 rounded-xl p-1.5 no-underline transition hover:bg-white/[0.08]"
      >
        <Avatar src={avatarUrl} name={name} designation={designation} size="sm" status="active" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-semibold text-white group-hover:text-white">
            {name}
          </div>
          <div className="truncate text-[11px] text-white/60">
            {designation}
          </div>
        </div>
      </Link>
    </div>
  );
}

async function TopbarUserSlot() {
  const sessionUser = await requireUser();
  const profile = await getUserProfileById(sessionUser.id);
  const name = profile?.name ?? sessionUser.name ?? sessionUser.email;
  const designation = profile?.designation || roleLabel(sessionUser.role);
  const avatarUrl = profile
    ? avatarUrlForUser(profile.id, profile.avatarPath, profile.updatedAt)
    : null;

  return (
    <ClickOutsideDetails>
      <summary
        aria-label={`Open account menu for ${name}`}
        className="flex cursor-pointer list-none items-center gap-2.5 rounded-full border border-line bg-surface py-1.5 pl-1.5 pr-3.5 shadow-2xs transition hover:border-brand/40 hover:bg-soft/50 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-2 [&::-webkit-details-marker]:hidden"
      >
        <Avatar
          src={avatarUrl}
          name={name}
          designation={designation}
          size={32}
          status="active"
          className="rounded-full ring-2 ring-brand/20"
          ringClassName="ring-surface"
        />
        <span className="max-w-28 truncate text-xs font-semibold text-ink group-hover:text-brand">
          {designation}
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted transition group-open:rotate-180" aria-hidden="true" />
      </summary>

      <div className="absolute right-0 top-full z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-line bg-surface p-2 shadow-xl shadow-slate-900/15">
        <div className="border-b border-line px-3 py-3">
          <p className="truncate text-sm font-semibold text-ink">{name}</p>
          <p className="mt-0.5 truncate text-xs text-muted">{designation}</p>
          <p className="mt-2 text-[10px] font-semibold uppercase tracking-wider text-muted">Official email</p>
          <p className="mt-0.5 break-all text-xs text-ink">{sessionUser.email}</p>
        </div>

        <nav aria-label="Account menu" className="space-y-1 pt-2">
          <Link href="/profile" className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-sm font-medium text-ink no-underline transition hover:bg-brand-soft hover:text-brand">
            <UserRound className="h-4 w-4 text-muted" aria-hidden="true" />
            Profile
          </Link>
          <Link href="/guide" className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-sm font-medium text-ink no-underline transition hover:bg-brand-soft hover:text-brand">
            <BookOpen className="h-4 w-4 text-muted" aria-hidden="true" />
            How to use guide
          </Link>
          <form action={signOutAction}>
            <button type="submit" className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-medium text-danger transition hover:bg-danger-soft">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </button>
          </form>
        </nav>
      </div>
    </ClickOutsideDetails>
  );
}

function SidebarNavSkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      {[3, 5, 2].map((count, groupIndex) => (
        <div key={groupIndex} className="space-y-2">
          <div className="mx-3 h-2.5 w-16 animate-pulse rounded bg-white/15" />
          {Array.from({ length: count }).map((_, i) => (
            <div key={i} className="mx-1 h-9 animate-pulse rounded-xl bg-white/[0.07]" />
          ))}
        </div>
      ))}
    </div>
  );
}

function SidebarFooterSkeleton() {
  return <div className="h-24 animate-pulse rounded-2xl bg-white/[0.07]" aria-hidden="true" />;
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
