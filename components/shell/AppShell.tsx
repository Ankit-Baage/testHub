"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { FlaskConical, Menu, Plus, X } from "lucide-react";
import { ConnectivityIndicator } from "./ConnectivityIndicator";

const ROUTE_TITLES: [string, string][] = [
  ["/dashboard", "Tech Lead Dashboard"],
  ["/my-dashboard", "My Dashboard"],
  ["/projects", "Projects"],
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
    <div className="min-h-screen bg-canvas lg:flex">
      {/* Desktop persistent left sidebar (lg+) */}
      <aside
        aria-label="Sidebar navigation"
        className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[268px] lg:shrink-0 lg:flex-col lg:border-r lg:border-line lg:bg-surface/95 lg:backdrop-blur"
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-line px-5">
          <Link
            href="/"
            className="flex items-center gap-3 no-underline"
            aria-label="TestHub home"
          >
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand to-accent text-white shadow-md shadow-brand/25">
              <FlaskConical className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 leading-tight">
              <span className="block text-sm font-bold tracking-tight text-ink">
                TestHub
              </span>
              <span className="block text-[10px] font-medium text-muted">
                QA Command Center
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
          <aside className="animate-slide-in-left relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-line bg-surface shadow-2xl">
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-line px-5">
              <Link
                href="/"
                className="flex items-center gap-3 no-underline"
                onClick={() => setMobileOpen(false)}
              >
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand to-accent text-white shadow-md shadow-brand/25">
                  <FlaskConical className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="leading-tight">
                  <span className="block text-sm font-bold tracking-tight text-ink">
                    TestHub
                  </span>
                  <span className="block text-[10px] font-medium text-muted">
                    QA Command Center
                  </span>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="grid h-9 w-9 place-items-center rounded-xl border border-line text-muted transition hover:bg-soft hover:text-ink"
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
      <div className="flex min-w-0 flex-1 flex-col">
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
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-brand to-accent text-white">
                <FlaskConical className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-medium text-muted">
                <span className="hidden sm:inline">TestHub</span>
                <span className="hidden text-line sm:inline">/</span>
                <Suspense fallback={<span className="font-semibold text-ink">Workspace</span>}>
                  <BreadcrumbLabel />
                </Suspense>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
            <ConnectivityIndicator />
            <Link
              href="/reports/new"
              className="ui-btn-secondary hidden px-3 py-1.5 text-xs sm:inline-flex"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New report
            </Link>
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
