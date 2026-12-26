"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CalendarClock,
  FileArchive,
  FileText,
  FolderKanban,
  GitBranch,
  LayoutDashboard,
  ListChecks,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserRound,
  Users,
  Webhook,
  type LucideIcon,
} from "lucide-react";

export type NavIcon =
  | "dashboard"
  | "projects"
  | "testCases"
  | "aiDrafts"
  | "runs"
  | "repoRuns"
  | "runReports"
  | "schedules"
  | "reports"
  | "webhooks"
  | "analytics"
  | "trends"
  | "quality"
  | "team"
  | "profile";

const icons: Record<NavIcon, LucideIcon> = {
  dashboard: LayoutDashboard,
  projects: FolderKanban,
  testCases: ListChecks,
  aiDrafts: Sparkles,
  runs: PlayCircle,
  repoRuns: GitBranch,
  runReports: FileArchive,
  schedules: CalendarClock,
  reports: FileText,
  webhooks: Webhook,
  analytics: BarChart3,
  trends: TrendingUp,
  quality: ShieldCheck,
  team: Users,
  profile: UserRound,
};

type Props = {
  href: string;
  label: string;
  icon: NavIcon;
  onNavigate?: () => void;
};

export function NavLink({ href, label, icon, onNavigate }: Props) {
  const pathname = usePathname();
  const active = pathname === href || pathname.startsWith(`${href}/`);
  const Icon = icons[icon];

  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={
        active
          ? "group relative flex items-center gap-3 rounded-xl bg-soft px-3 py-2 text-sm font-semibold text-brand no-underline shadow-xs ring-1 ring-brand/15 transition"
          : "group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-muted no-underline transition hover:bg-surface-2 hover:text-ink"
      }
    >
      {active && (
        <span
          aria-hidden="true"
          className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-brand to-accent"
        />
      )}
      <span
        className={
          active
            ? "grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-brand to-accent text-white shadow-sm shadow-brand/25"
            : "grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-surface-2 text-muted transition group-hover:bg-soft group-hover:text-brand"
        }
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="truncate">{label}</span>
    </Link>
  );
}
