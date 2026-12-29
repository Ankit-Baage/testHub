import Link from "next/link";
import { Suspense } from "react";
import {
  Activity,
  ArrowRight,
  CalendarDays,
  CircleAlert,
  ClipboardCheck,
  FileCheck2,
  FolderKanban,
  Layers3,
  ListChecks,
  PlayCircle,
  Plus,
  ShieldCheck,
  TrendingUp,
  UserRound,
} from "lucide-react";
import { Avatar } from "../../../components/ui/Avatar";
import { RepoCloneButton } from "../../../components/ui/RepoCloneButton";
import { StatCard } from "../../../components/ui/StatCard";
import { StatusBadge, statusBarClass } from "../../../components/ui/StatusBadge";
import { projectSourceHref } from "../../../lib/projects/source";
import { requireTester } from "../../../lib/auth/session";
import { getUserProfileById } from "../../../lib/auth/users";
import { avatarUrlForUser } from "../../../lib/data/avatar-paths";
import {
  listModuleAssignmentsForUser,
  listProjectAssignmentsForUser,
} from "../../../lib/data/assignments";
import { formatStatus } from "../../../lib/data/types";
import { getAnalyticsOverview } from "../../../lib/data/analytics";
import { getTrendsOverview, type TrendSeries } from "../../../lib/data/trends";
import { getQualityOverview } from "../../../lib/data/quality";
import { listProjectGateSummaries } from "../../../lib/data/quality-gates";
import { pool } from "../../../lib/db";

export const metadata = { title: "My Dashboard — DevCrew" };



const barClass = statusBarClass;

function MiniTrend({ series }: { series: TrendSeries }) {
  const max = Math.max(1, ...series.points.map((p) => p.total));
  const activeStatuses = series.statuses.filter((s) => series.totals[s] > 0);
  return (
    <div className="rounded-2xl border border-line bg-surface-2 p-4">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-ink">{series.title}</p>
          <p className="mt-0.5 text-xs text-muted">Last {series.points.length} days · real records</p>
        </div>
        <p className="text-lg font-bold tabular-nums text-ink">{series.total}</p>
      </div>
      <div className="mt-4 flex h-20 items-end gap-[3px]">
        {series.points.map((point) => (
          <div key={point.date} className="flex h-full flex-1 items-end" title={`${point.date}: ${point.total}`}>
            <div className="flex w-full flex-col justify-end overflow-hidden rounded-sm" style={{ height: `${Math.max((point.total / max) * 100, point.total > 0 ? 8 : 0)}%` }}>
              {activeStatuses.map((status) => {
                const count = point.statuses[status] ?? 0;
                if (count === 0) return null;
                return <div key={status} className={barClass(status)} style={{ height: `${(count / Math.max(point.total, 1)) * 100}%` }} />;
              })}
              {point.total === 0 && <div className="h-px w-full bg-line" />}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-muted">
        {activeStatuses.length === 0 ? (
          <span>No records in this range.</span>
        ) : (
          activeStatuses.slice(0, 4).map((status) => (
            <span key={status} className="inline-flex items-center gap-1">
              <span className={`h-2 w-2 rounded-sm ${barClass(status)}`} />
              {status}: {series.totals[status]}
            </span>
          ))
        )}
      </div>
    </div>
  );
}

async function MyDashboardContent() {
  const user = await requireTester();
  const userId = Number(user.id);
  const [profile, projectAssignments, moduleAssignments, reportCounts, analytics, trends, quality, gateSummaries, repoRunCountRes] = await Promise.all([
    getUserProfileById(user.id),
    listProjectAssignmentsForUser(userId),
    listModuleAssignmentsForUser(userId),
    pool.query(
      `SELECT status, count(*)::int AS n FROM test_reports WHERE author_id = $1 GROUP BY status`,
      [user.id],
    ),
    getAnalyticsOverview(user),
    getTrendsOverview(user, { days: 30, projectId: null }),
    getQualityOverview(user),
    listProjectGateSummaries(user),
    pool.query(`SELECT count(*)::int AS n FROM repo_test_runs WHERE requested_by = $1`, [user.id]),
  ]);

  const reportsTotal = reportCounts.rows.reduce((sum, r) => sum + Number(r.n ?? 0), 0);
  const reportsSubmitted = Number(reportCounts.rows.find((r) => r.status === "SUBMITTED")?.n ?? 0);
  const reportsChanges = Number(reportCounts.rows.find((r) => r.status === "CHANGES_REQUESTED")?.n ?? 0);
  const repoRunCount = Number(repoRunCountRes.rows[0]?.n ?? 0);

  const activeProjectAssignments = projectAssignments.filter((a) => a.isActive);
  const activeModuleAssignments = moduleAssignments.filter((a) => a.isActive);

  const displayName = profile?.name ?? user.name ?? user.email;
  const avatarUrl = profile ? avatarUrlForUser(profile.id, profile.avatarPath, profile.updatedAt) : null;

  const failingGates = gateSummaries.flatMap((p) =>
    p.evaluations.filter((e) => e.enabled && e.status === "FAIL").map((e) => ({ ...e, projectId: p.projectId, projectName: p.projectName })),
  );
  const pendingReports = quality.reportAttention.filter((r) => r.status === "SUBMITTED" || r.status === "CHANGES_REQUESTED").slice(0, 5);
  const nextActions = [
    ...quality.reportAttention
      .filter((r) => r.status === "CHANGES_REQUESTED")
      .slice(0, 2)
      .map((r) => ({
        key: `report-changes-${r.id}`,
        label: `Report needs changes: ${r.title}`,
        detail: `${r.projectName} · ${r.status}`,
        href: `/reports/${r.id}`,
        tone: "danger" as const,
      })),
    ...failingGates.slice(0, 2).map((g) => ({
      key: `gate-${g.projectId}-${g.policyId}`,
      label: `Quality gate failing: ${g.name}`,
      detail: g.projectName,
      href: `/projects/${g.projectId}`,
      tone: "danger" as const,
    })),
    ...quality.attentionRuns.slice(0, 2).map((r) => ({
      key: `run-${r.id}`,
      label: `Automated run needs attention: #${r.id} ${r.name}`,
      detail: `${r.projectName} · ${r.status}`,
      href: `/runs/${r.id}`,
      tone: "danger" as const,
    })),
    ...quality.attentionCaseExecutions.slice(0, 2).map((c, i) => ({
      key: `case-${c.testCaseId}-${i}`,
      label: `Manual execution ${c.status.toLowerCase()}: ${c.caseTitle}`,
      detail: `${c.projectName} · ${c.testerName}`,
      href: `/test-cases/${c.testCaseId}`,
      tone: "warn" as const,
    })),
    ...quality.reportAttention
      .filter((r) => r.status === "SUBMITTED")
      .slice(0, 2)
      .map((r) => ({
        key: `report-submitted-${r.id}`,
        label: `Report awaiting review: ${r.title}`,
        detail: `${r.projectName} · by ${r.authorName}`,
        href: `/reports/${r.id}`,
        tone: "warn" as const,
      })),
  ].slice(0, 6);

  return (
    <main className="space-y-7">
      <section className="relative overflow-hidden rounded-3xl border border-slate-800/40 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800 p-6 text-white shadow-lg shadow-slate-900/10 sm:p-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-brand/20 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 left-1/3 h-56 w-56 rounded-full bg-accent/15 blur-3xl" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-4">
            <Avatar src={avatarUrl} name={displayName} designation={profile?.designation || "Tester"} size="lg" className="ring-2 ring-white/25" />
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-widest text-indigo-200">Team member workspace</p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">Hello, {displayName}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-indigo-100/85">
                {profile?.designation && <span>{profile.designation}</span>}
                {profile?.yearOfJoining && (
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                    Joined {profile.yearOfJoining}
                  </span>
                )}
                <span>Showing work and signals scoped to you</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/reports/new" className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-indigo-950 no-underline shadow-sm transition hover:bg-indigo-50">
              <Plus className="h-4 w-4" aria-hidden="true" />
              New report
            </Link>
            <Link href="/profile" className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white no-underline backdrop-blur transition hover:bg-white/20">
              <UserRound className="h-4 w-4" aria-hidden="true" />
              Profile
            </Link>
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="My projects" value={activeProjectAssignments.length} hint={`${analytics.projects} visible projects`} href="/projects" icon={FolderKanban} tone="brand" />
        <StatCard label="My reports" value={reportsTotal} hint={`${reportsSubmitted} submitted · ${reportsChanges} changes requested`} href="/reports" icon={FileCheck2} tone="success" />
        <StatCard label="Module assignments" value={activeModuleAssignments.length} hint="Active modules assigned to you" href="/test-cases" icon={Layers3} tone="info" />
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <section className="ui-card overflow-hidden xl:col-span-7">
          <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-soft text-brand ring-1 ring-brand/10"><FolderKanban className="h-5 w-5" aria-hidden="true" /></span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-muted">Projects</p>
                <h2 className="mt-1 text-lg font-semibold tracking-tight text-ink">Your project overview</h2>
                <p className="mt-1 text-sm text-muted">Projects assigned to you, with modules and test work inside each project.</p>
              </div>
            </div>
            <Link href="/projects" aria-label="Open projects list" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-muted transition hover:border-brand/30 hover:bg-brand-soft hover:text-brand">
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </Link>
          </div>
          <div className="grid gap-4 p-6 sm:grid-cols-3">
            <div className="rounded-2xl border border-line bg-surface-2 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Assigned projects</p>
              <p className="mt-2 text-3xl font-bold tracking-tight text-ink tabular-nums">{activeProjectAssignments.length}</p>
              <p className="mt-1 text-xs text-muted">Active project assignments</p>
            </div>
            <div className="rounded-2xl border border-line bg-surface-2 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Modules</p>
              <p className="mt-2 text-3xl font-bold tracking-tight text-ink tabular-nums">{activeModuleAssignments.length}</p>
              <p className="mt-1 text-xs text-muted">Active module assignments</p>
            </div>
            <div className="rounded-2xl border border-line bg-surface-2 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Latest project</p>
              {activeProjectAssignments[0] ? (
                <>
                  <Link href={`/projects/${activeProjectAssignments[0].projectId}`} className="mt-2 block truncate text-base font-semibold text-ink no-underline hover:text-brand">{activeProjectAssignments[0].projectName}</Link>
                  <p className="mt-1 text-xs text-muted">Due {activeProjectAssignments[0].dueDate ?? "—"}</p>
                </>
              ) : (
                <>
                  <p className="mt-2 text-base font-semibold text-ink">No assignments</p>
                  <p className="mt-1 text-xs text-muted">Ask admin to assign a project</p>
                </>
              )}
            </div>
          </div>
          <div className="border-t border-line px-6 py-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-ink">Active project assignments</p>
              <Link href="/projects" className="ui-link inline-flex items-center gap-1 text-xs">View all projects <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>
            </div>
            {activeProjectAssignments.length === 0 ? (
              <p className="ui-empty mt-4">No active project assignments.</p>
            ) : (
              <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
                {activeProjectAssignments.slice(0, 5).map((assignment) => (
                  <li key={assignment.id}>
                    <Link href={`/projects/${assignment.projectId}`} className="flex items-center justify-between gap-4 px-4 py-3 no-underline transition hover:bg-soft/45">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-ink">{assignment.projectName}</span>
                          <span className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted">{assignment.projectCode}</span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-muted">{assignment.note || "No note"}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="hidden text-xs text-muted sm:block">Due {assignment.dueDate ?? "—"}</span>
                        <StatusBadge value={assignment.status} label={formatStatus(assignment.status)} />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="ui-card p-6 xl:col-span-5">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-amber-50 text-amber-700 ring-1 ring-amber-200"><CircleAlert className="h-4 w-4" aria-hidden="true" /></span>
            <div>
              <h2 className="text-sm font-semibold text-ink">Needs attention</h2>
              <p className="text-xs text-muted">Real signals from your scoped work.</p>
            </div>
          </div>
          {nextActions.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
              <p className="text-sm font-medium text-emerald-900">No urgent signals right now.</p>
              <p className="mt-1 text-xs text-emerald-800">Changes requested, failing runs, blocked tests, and failing quality gates will appear here.</p>
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {nextActions.map((item) => (
                <li key={item.key}>
                  <Link href={item.href} className="block rounded-xl border border-line bg-surface-2 px-4 py-3 no-underline transition hover:border-brand/25 hover:bg-soft/40">
                    <div className="flex items-start gap-3">
                      <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${item.tone === "danger" ? "bg-rose-500" : "bg-amber-500"}`} />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink">{item.label}</p>
                        <p className="mt-0.5 text-xs text-muted">{item.detail}</p>
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-5">
            <Link href="/reports" className="rounded-xl border border-line p-3 no-underline hover:bg-soft/40">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Reports to follow up</p>
              <p className="mt-1 text-2xl font-bold text-ink tabular-nums">{pendingReports.length}</p>
            </Link>
            <Link href="/projects" className="rounded-xl border border-line p-3 no-underline hover:bg-soft/40">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Failing quality gates</p>
              <p className="mt-1 text-2xl font-bold text-ink tabular-nums">{failingGates.length}</p>
            </Link>
          </div>
        </section>
      </div>

      <section className="ui-card p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted">Insights</p>
            <h2 className="mt-1 text-lg font-semibold tracking-tight text-ink">Your workspace snapshot</h2>
            <p className="mt-1 text-sm text-muted">Real counts from records you can access. No fake metrics.</p>
          </div>
          <Link href="/analytics" className="ui-link inline-flex items-center gap-1 text-xs">
            View analytics
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
          {[
            { label: "Projects", value: analytics.projects, href: "/projects", icon: FolderKanban },
            { label: "Modules", value: analytics.modules, href: "/projects", icon: Layers3 },
            { label: "Test cases", value: analytics.testCases, href: "/test-cases", icon: ListChecks },
            { label: "Manual executions", value: analytics.manualExecutions.total, href: "/test-cases", icon: Activity, sub: `${analytics.manualExecutions.last30Days} in 30 days` },
            { label: "Automated runs", value: analytics.runs.total, href: "/runs", icon: PlayCircle, sub: `${analytics.runs.last30Days} in 30 days` },
            { label: "Repo/local runs", value: repoRunCount, href: "/repo-runs", icon: TrendingUp, sub: `${analytics.reports.last30Days} reports / 30 days` },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <Link key={card.label} href={card.href} className="rounded-2xl border border-line bg-surface-2 p-4 no-underline transition hover:border-brand/25 hover:bg-soft/40">
                <div className="flex items-center gap-2 text-muted"><Icon className="h-4 w-4" aria-hidden="true" /><span className="text-xs font-medium">{card.label}</span></div>
                <p className="mt-2 text-2xl font-bold text-ink tabular-nums">{card.value}</p>
                {card.sub && <p className="mt-1 text-[11px] text-muted">{card.sub}</p>}
              </Link>
            );
          })}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-soft text-brand"><TrendingUp className="h-4 w-4" aria-hidden="true" /></span>
            <div>
              <h2 className="text-sm font-semibold text-ink">Trends</h2>
              <p className="text-xs text-muted">Last 30 days, based on real records you can access.</p>
            </div>
          </div>
          <Link href="/trends" className="ui-link inline-flex items-center gap-1 text-xs">
            View trends
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          {trends.series.map((series) => <MiniTrend key={series.key} series={series} />)}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-12">
        <section className="ui-card overflow-hidden xl:col-span-7">
          <div className="flex items-center justify-between gap-3 border-b border-line px-6 py-4">
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"><ShieldCheck className="h-4 w-4" aria-hidden="true" /></span>
              <div>
                <h2 className="text-sm font-semibold text-ink">Quality gates</h2>
                <p className="text-xs text-muted">Real pass/fail signals for projects you can access.</p>
              </div>
            </div>
            <Link href="/quality" className="ui-link inline-flex items-center gap-1 text-xs">
              View quality page
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          {gateSummaries.length === 0 ? (
            <div className="p-6"><p className="ui-empty mt-0">No quality gate policies configured for your visible projects yet.</p></div>
          ) : (
            <div className="divide-y divide-line">
              {gateSummaries.map((project) => {
                const passing = project.evaluations.filter((e) => e.enabled && e.status === "PASS").length;
                const enabled = project.evaluations.filter((e) => e.enabled).length;
                const failing = project.evaluations.filter((e) => e.enabled && e.status === "FAIL").length;
                return (
                  <div key={project.projectId} className="px-6 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <Link href={`/projects/${project.projectId}`} className="text-sm font-semibold text-ink no-underline hover:text-brand">{project.projectName}</Link>
                      <div className="flex items-center gap-2 text-xs">
                        <span className={failing > 0 ? "font-medium text-rose-700" : "font-medium text-emerald-700"}>{passing}/{enabled} passing</span>
                        {failing > 0 && <span className="rounded-full bg-rose-50 px-2 py-0.5 font-medium text-rose-700 ring-1 ring-rose-200">{failing} failing</span>}
                      </div>
                    </div>
                    <ul className="mt-3 space-y-1.5">
                      {project.evaluations.slice(0, 4).map((g) => (
                        <li key={g.policyId} className="flex flex-wrap items-center gap-2 text-xs">
                          <StatusBadge value={g.status} />
                          <span className="text-ink">{g.name}</span>
                          <span className="text-muted">— {g.reason}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="ui-card overflow-hidden xl:col-span-5">
          <div className="flex items-center gap-2.5 border-b border-line px-6 py-4">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-info-soft text-info">
              <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-ink">Module assignments</h2>
              <p className="text-xs text-muted">Specific modules ready for execution</p>
            </div>
          </div>
          {activeModuleAssignments.length === 0 ? (
            <div className="p-6"><p className="ui-empty mt-0">No active module assignments.</p></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="ui-table">
                <thead className="border-b border-line bg-surface-2">
                  <tr>
                    <th className="ui-th pl-6">Module</th>
                    <th className="ui-th">Project</th>
                    <th className="ui-th">Status</th>
                    <th className="ui-th pr-6">Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {activeModuleAssignments.slice(0, 8).map((assignment) => {
                    const sourceHref = projectSourceHref(assignment.projectSourceType, assignment.projectSourceLocation);
                    const branchHint = `qa/tests/${assignment.moduleCode.trim().toLowerCase().replace(/[^a-z0-9._-]+/g, "-")}`;
                    return (
                      <tr key={assignment.id}>
                        <td className="ui-td pl-6">
                          <div className="font-semibold text-ink">{assignment.moduleName}</div>
                          <div className="mt-0.5 font-mono text-[11px] text-muted">{assignment.moduleCode} · {branchHint}</div>
                        </td>
                        <td className="ui-td">
                          <Link href={`/projects/${assignment.projectId}`} className="ui-link">{assignment.projectName}</Link>
                          {assignment.projectSourceType === "GIT" && assignment.projectSourceLocation && (
                            <div className="mt-1.5">
                              <RepoCloneButton
                                projectId={assignment.projectId}
                                repoUrl={assignment.projectSourceLocation}
                                sourceHref={sourceHref}
                                moduleCode={assignment.moduleCode}
                                compact
                              />
                            </div>
                          )}
                        </td>
                        <td className="ui-td">
                          <StatusBadge value={assignment.status} label={formatStatus(assignment.status)} />
                        </td>
                        <td className="ui-td pr-6 tabular-nums">{assignment.dueDate ?? "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function MyDashboardSkeleton() {
  return (
    <main className="space-y-7" aria-busy="true" aria-label="Loading dashboard">
      <div className="h-36 animate-pulse rounded-3xl bg-slate-900/10" />
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => <div key={i} className="ui-card h-32 animate-pulse" />)}
      </div>
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="ui-card h-[420px] animate-pulse xl:col-span-7" />
        <div className="ui-card h-[420px] animate-pulse xl:col-span-5" />
      </div>
      <div className="ui-card h-40 animate-pulse" />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="ui-card h-52 animate-pulse" />
        <div className="ui-card h-52 animate-pulse" />
        <div className="ui-card h-52 animate-pulse" />
      </div>
    </main>
  );
}

export default function MyDashboardPage() {
  return (
    <Suspense fallback={<MyDashboardSkeleton />}>
      <MyDashboardContent />
    </Suspense>
  );
}
