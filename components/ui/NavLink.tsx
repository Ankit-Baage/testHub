"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  CalendarClock,
  ClipboardCheck,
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
  | "testingAssignments"
  | "assignments"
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
  | "profile"
  | "guide";

const icons: Record<NavIcon, LucideIcon> = {
  dashboard: LayoutDashboard,
  projects: FolderKanban,
  testCases: ListChecks,
  testingAssignments: ClipboardCheck,
  assignments: ListChecks,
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
  guide: BookOpen,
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
          ? "group relative flex items-center gap-3 rounded-xl bg-white/10 px-3 py-2 text-sm font-semibold text-white no-underline shadow-sm ring-1 ring-white/10 transition"
          : "group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-white/70 no-underline transition hover:bg-white/[0.08] hover:text-white"
      }
    >
      {active && (
        <span
          aria-hidden="true"
          className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-accent"
        />
      )}
      <span
        className={
          active
            ? "grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-accent text-brand-navy-deep shadow-sm"
            : "grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white/[0.07] text-brand-sky transition group-hover:bg-white/15 group-hover:text-white"
        }
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="truncate">{label}</span>
    </Link>
  );
}
