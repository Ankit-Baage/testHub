"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { DevCrewMark } from "../brand/DevCrewMark";
import { DevCrewWordmark } from "../brand/DevCrewWordmark";

const ROUTE_TITLES: [string, string][] = [
  ["/assignments", "Assignments"],
  ["/dashboard", "Admin Dashboard"],
  ["/my-dashboard", "My Dashboard"],
  ["/projects", "Projects"],
  ["/testing-assignments", "Assignments"],
  ["/test-cases", "Test Cases"],
  ["/ai-drafts", "AI Drafts"],
  ["/runs", "Automation Runs"],
  ["/repo-runs", "Repo Test Runs"],
  ["/run-reports", "Run Reports"],
  ["/schedules", "Schedules"],
  ["/reports/new", "New Report"],
  ["/reports", "Reports"],
  ["/webhooks", "Webhooks"],
  ["/analytics", "Analytics"],
  ["/trends", "Trends"],
  ["/quality", "Quality Signals"],
  ["/team", "Team Members"],
  ["/profile", "My Profile"],
  ["/guide", "How to Use Guide"],
];

function resolvePageLabel(pathname: string): string {
  for (const [prefix, label] of ROUTE_TITLES) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
      return label;
    }
  }
  return "Workspace";
}

function BreadcrumbLabel() {
  const pathname = usePathname();
  const assignmentMatch = pathname.match(/^\/assignments\/(\d+)(?:\/|$)/);
  const assignmentId = assignmentMatch?.[1] ?? null;
  const projectMatch = pathname.match(/^\/projects\/(\d+)(?:\/|$)/);
  const projectId = projectMatch?.[1] ?? null;
  const [projectLabel, setProjectLabel] = useState<string | null>(null);

  useEffect(() => {
    if (!projectId) {
      setProjectLabel(null);
      return;
    }

    const controller = new AbortController();
    setProjectLabel(null);
    fetch(`/api/projects/${projectId}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Project unavailable");
        const payload = await response.json() as { project?: { code?: string } };
        setProjectLabel(payload.project?.code ? `${payload.project.code} #${projectId}` : `Project #${projectId}`);
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setProjectLabel(`Project #${projectId}`);
      });

    return () => controller.abort();
  }, [projectId]);

  if (assignmentId) {
    return (
      <span className="flex min-w-0 items-center gap-2 truncate font-semibold text-ink" aria-label={`Assignments / #${assignmentId}`}>
        <Link href="/assignments" className="shrink-0 text-muted no-underline transition hover:text-brand">Assignments</Link>
        <span className="shrink-0 text-line">/</span>
        <span className="truncate">#{assignmentId}</span>
      </span>
    );
  }

  if (projectId) {
    return (
      <span className="flex min-w-0 items-center gap-2 truncate font-semibold text-ink" aria-label={`Projects / ${projectLabel ?? `Project #${projectId}`}`}>
        <Link href="/projects" className="shrink-0 text-muted no-underline transition hover:text-brand">Projects</Link>
        <span className="shrink-0 text-line">/</span>
        <span className="truncate">{projectLabel ?? `Project #${projectId}`}</span>
      </span>
    );
  }

  return (
    <span className="truncate font-semibold text-ink">
      {resolvePageLabel(pathname)}
    </span>
  );
}

type AppShellProps = {
  sidebarNav: React.ReactNode;
  sidebarFooter: React.ReactNode;
  topbarUser: React.ReactNode;
  children: React.ReactNode;
};

export function AppShell({
  sidebarNav,
  sidebarFooter,
  topbarUser,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  // Prevent background scrolling and support Escape key while drawer is open on mobile.
  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);

  return (
    <div className="min-h-screen bg-canvas">
      {/* Desktop persistent left sidebar (lg+) */}
      <aside
        aria-label="Sidebar navigation"
        className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:flex lg:h-screen lg:w-[268px] lg:flex-col lg:border-r lg:border-white/10 lg:bg-gradient-to-b lg:from-brand-navy-deep lg:via-brand-navy lg:to-brand-night"
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-5">
          <Link
            href="/"
            className="flex items-center gap-3 no-underline"
            aria-label="DevCrew home"
          >
            <DevCrewMark className="h-9 w-9 shadow-md shadow-brand/20" alt="" />
            <div className="min-w-0 leading-tight">
              <DevCrewWordmark className="block text-sm tracking-tight text-ink" />
              <span className="block text-[10px] font-medium text-white/65">
                Tech Team Workspace
              </span>
            </div>
          </Link>
        </div>

        <nav
          aria-label="Primary navigation"
          className="flex-1 overflow-y-auto px-3.5 py-5"
        >
          {sidebarNav}
        </nav>

        <div className="shrink-0 border-t border-line p-3.5">
          {sidebarFooter}
        </div>
      </aside>

      {/* Mobile slide-over drawer (< lg) */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="animate-fade-in fixed inset-0 bg-ink/40 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="animate-slide-in-left relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-white/10 bg-gradient-to-b from-brand-navy-deep via-brand-navy to-brand-night shadow-2xl">
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-5">
              <Link
                href="/"
                className="flex items-center gap-3 no-underline"
                onClick={() => setMobileOpen(false)}
              >
                <DevCrewMark className="h-9 w-9 shadow-md shadow-brand/20" alt="" />
                <div className="leading-tight">
                  <DevCrewWordmark className="block text-sm tracking-tight text-ink" />
                  <span className="block text-[10px] font-medium text-white/65">
                    Tech Team Workspace
                  </span>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="grid h-9 w-9 place-items-center rounded-xl border border-white/15 text-white/70 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <nav
              aria-label="Mobile navigation"
              className="flex-1 overflow-y-auto px-3.5 py-5"
              onClick={(event) => {
                if ((event.target as HTMLElement).closest("a")) {
                  setMobileOpen(false);
                }
              }}
            >
              {sidebarNav}
            </nav>

            <div className="shrink-0 border-t border-line p-3.5">
              {sidebarFooter}
            </div>
          </aside>
        </div>
      )}

      {/* Main application column */}
      <div className="flex min-h-screen min-w-0 flex-col lg:ml-[268px]">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-line bg-surface/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-surface text-ink transition hover:border-brand hover:bg-soft hover:text-brand lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-2 lg:hidden">
              <DevCrewMark className="h-7 w-7" alt="DevCrew" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-medium text-muted">
                <DevCrewWordmark className="hidden sm:inline" />
                <span className="hidden text-line sm:inline">/</span>
                <Suspense fallback={<span className="font-semibold text-ink">Workspace</span>}>
                  <BreadcrumbLabel />
                </Suspense>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
            {topbarUser}
          </div>
        </header>

        <div className="animate-fade-in mx-auto w-full max-w-[1380px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </div>
      </div>
    </div>
  );
}


