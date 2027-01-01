import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FolderKanban,
  Layers3,
  TriangleAlert,
} from "lucide-react";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { requireTester } from "../../../lib/auth/session";
import { getUserProfileById } from "../../../lib/auth/users";
import { listModuleAssignmentsForUser, listProjectAssignmentsForUser, listModuleDepartmentAssignmentsForUser } from "../../../lib/data/assignments";
import { formatStatus, testingTypeLabels } from "../../../lib/data/types";
import { listTestingAssignmentsForUser } from "../../../lib/data/testing-assignments";
import { dateOnly } from "../../../lib/data/date-only";
import { assignmentDetailHref } from "../../../lib/data/assignment-route";

export const metadata = { title: "My Dashboard — DevCrew" };

type DueItem = {
  key: string;
  projectId: number;
  projectName: string;
  label: string;
  date: string;
  href: string;
  kind: "testing" | "project" | "module";
};

function dueState(date: string): { days: number; label: string; urgent: boolean } {
  const normalized = dateOnly(date);
  if (!normalized) return { days: Number.POSITIVE_INFINITY, label: "Due date unavailable", urgent: false };
  const [year, month, day] = normalized.split("-").map(Number);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const due = Date.UTC(year, month - 1, day);
  const days = Math.round((due - today) / 86_400_000);
  if (days < 0) return { days, label: `${Math.abs(days)} day${days === -1 ? "" : "s"} overdue`, urgent: true };
  if (days === 0) return { days, label: "Due today", urgent: true };
  if (days === 1) return { days, label: "Due tomorrow", urgent: true };
  return { days, label: `Due in ${days} days`, urgent: days <= 7 };
}

async function MyDashboardContent() {
  const user = await requireTester();
  const userId = Number(user.id);
  const [profile, projectAssignments, moduleAssignments, moduleDepartmentAssignments, testingAssignments] = await Promise.all([
    getUserProfileById(user.id),
    listProjectAssignmentsForUser(userId),
    listModuleAssignmentsForUser(userId),
    listModuleDepartmentAssignmentsForUser(userId),
    listTestingAssignmentsForUser(user),
  ]);

  const activeProjects = projectAssignments.filter((assignment) => assignment.isActive);
  const activeModules = moduleAssignments.filter((assignment) => assignment.isActive);
  const activeDepartmentAssignments = moduleDepartmentAssignments.filter((assignment) => assignment.isActive);
  const displayName = profile?.name?.trim() || user.name?.trim() || user.email;
  const projectMap = new Map<number, {
    id: number;
    name: string;
    code: string;
    projects: typeof activeProjects;
    modules: typeof activeModules;
    departments: typeof activeDepartmentAssignments;
    tests: typeof testingAssignments;
  }>();
  const ensureProject = (id: number, name: string, code: string) => {
    let project = projectMap.get(id);
    if (!project) {
      project = { id, name, code, projects: [], modules: [], departments: [], tests: [] };
      projectMap.set(id, project);
    }
    return project;
  };
  for (const assignment of activeProjects) ensureProject(assignment.projectId, assignment.projectName, assignment.projectCode).projects.push(assignment);
  for (const assignment of activeModules) ensureProject(assignment.projectId, assignment.projectName, assignment.projectCode).modules.push(assignment);
  for (const assignment of activeDepartmentAssignments) ensureProject(assignment.projectId, assignment.projectName, assignment.projectCode).departments.push(assignment);
  for (const assignment of testingAssignments) ensureProject(assignment.projectId, assignment.projectName, assignment.projectCode).tests.push(assignment);
  const projects = [...projectMap.values()].sort((a, b) => a.name.localeCompare(b.name));

  const dueItems: DueItem[] = [
    ...activeProjects.flatMap((assignment) => assignment.dueDate ? [{
      key: `project-${assignment.publicId}`, projectId: assignment.projectId, projectName: assignment.projectName,
      label: "Project work", date: assignment.dueDate, href: assignmentDetailHref(assignment.publicId), kind: "project" as const,
    }] : []),
    ...activeModules.flatMap((assignment) => assignment.dueDate ? [{
      key: `module-${assignment.publicId}`, projectId: assignment.projectId, projectName: assignment.projectName,
      label: assignment.moduleName, date: assignment.dueDate, href: assignmentDetailHref(assignment.publicId), kind: "module" as const,
    }] : []),
    ...activeDepartmentAssignments.flatMap((assignment) => assignment.dueDate ? [{
      key: `department-${assignment.publicId}`, projectId: assignment.projectId, projectName: assignment.projectName,
      label: `${assignment.moduleName} · ${assignment.department.toLowerCase()} work`, date: assignment.dueDate,
      href: assignmentDetailHref(assignment.publicId), kind: "module" as const,
    }] : []),
    ...testingAssignments.flatMap((assignment) => assignment.dueDate ? [{
      key: `test-${assignment.publicId}`, projectId: assignment.projectId, projectName: assignment.projectName,
      label: assignment.scope === "PROJECT" ? "Project testing" : `${assignment.moduleName ?? "Module"} testing`,
      date: assignment.dueDate, href: assignmentDetailHref(assignment.publicId), kind: "testing" as const,
    }] : []),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const upcomingDueItems = dueItems.filter((item) => dueState(item.date).days <= 7);
  const dueSoon = upcomingDueItems.slice(0, 6);
  const allAssignments = [...activeProjects, ...activeModules, ...activeDepartmentAssignments, ...testingAssignments];
  const assignmentsOpen = allAssignments.filter((assignment) => assignment.status !== "APPROVED").length;

  return (
    <main className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-brand-navy-deep via-brand-navy to-brand-night px-5 py-6 text-white shadow-xl shadow-brand-navy-deep/15 sm:px-7">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-brand/25 blur-3xl" />
        <h1 className="relative text-xl font-bold tracking-tight sm:text-2xl">Welcome back, {displayName}</h1>
      </section>

      <section aria-label="My work summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Link href="/projects" className="group ui-card flex items-center justify-between gap-3 p-4 no-underline transition hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-md">
          <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-soft text-brand"><FolderKanban className="h-5 w-5" aria-hidden="true" /></span><span><span className="block text-xs font-semibold uppercase tracking-wide text-muted">Total projects</span><span className="mt-1 block text-2xl font-bold text-ink">{projects.length}</span></span></div><ArrowRight className="h-4 w-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand" aria-hidden="true" />
        </Link>
        <Link href="/work" className="group ui-card flex items-center justify-between gap-3 p-4 no-underline transition hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-md">
          <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-info-soft text-info"><Layers3 className="h-5 w-5" aria-hidden="true" /></span><span><span className="block text-xs font-semibold uppercase tracking-wide text-muted">Assigned modules</span><span className="mt-1 block text-2xl font-bold text-ink">{new Set([...activeModules.map((assignment) => assignment.moduleId), ...activeDepartmentAssignments.map((assignment) => assignment.moduleId)]).size}</span></span></div><ArrowRight className="h-4 w-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand" aria-hidden="true" />
        </Link>
        <Link href="/assignments" className="group ui-card flex items-center justify-between gap-3 p-4 no-underline transition hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-md">
          <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-50 text-amber-700"><ClipboardCheck className="h-5 w-5" aria-hidden="true" /></span><span><span className="block text-xs font-semibold uppercase tracking-wide text-muted">Assignments</span><span className="mt-1 block text-2xl font-bold text-ink">{allAssignments.length}</span><span className="text-[11px] text-muted">{assignmentsOpen} still open</span></span></div><ArrowRight className="h-4 w-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand" aria-hidden="true" />
        </Link>
        <Link href="/assignments" className="group ui-card flex items-center justify-between gap-3 p-4 no-underline transition hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-md">
          <div className="flex items-center gap-3"><span className={`grid h-10 w-10 place-items-center rounded-xl ${upcomingDueItems.some((item) => dueState(item.date).urgent) ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}><CalendarClock className="h-5 w-5" aria-hidden="true" /></span><span><span className="block text-xs font-semibold uppercase tracking-wide text-muted">Due soon</span><span className="mt-1 block text-2xl font-bold text-ink">{upcomingDueItems.length}</span><span className="text-[11px] text-muted">Overdue or within 7 days</span></span></div><ArrowRight className="h-4 w-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand" aria-hidden="true" />
        </Link>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,0.85fr)]">
        <section className="ui-card overflow-hidden">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div><h2 className="text-base font-bold text-ink">Your projects and modules</h2><p className="mt-1 text-sm text-muted">Open a project to view its source, modules, and latest work.</p></div>
            <Link href="/projects" className="ui-link inline-flex items-center gap-1 text-sm font-semibold">All projects <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
          </header>
          {projects.length === 0 ? <div className="p-6"><p className="ui-empty mt-0">No project or module work has been assigned to you yet.</p></div> : <div className="divide-y divide-line">
            {projects.map((project) => {
              const moduleWork = new Map<string, { moduleId: number; moduleName: string; moduleCode: string; department: string; status: string; dueDate: string | null }>();
              for (const assignment of project.modules) moduleWork.set(`${assignment.moduleId}:${assignment.phase}`, {
                moduleId: assignment.moduleId, moduleName: assignment.moduleName, moduleCode: assignment.moduleCode,
                department: assignment.phase, status: assignment.status, dueDate: assignment.dueDate,
              });
              for (const assignment of project.departments) moduleWork.set(`${assignment.moduleId}:${assignment.department}`, {
                moduleId: assignment.moduleId, moduleName: assignment.moduleName, moduleCode: assignment.moduleCode,
                department: assignment.department, status: assignment.status, dueDate: assignment.dueDate,
              });
              const assignedModuleCount = new Set([...moduleWork.values()].map((assignment) => assignment.moduleId)).size;
              return <article key={project.id} className="px-5 py-4 transition hover:bg-brand-soft/10">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/projects/${project.id}`} className="group inline-flex max-w-full items-center gap-2 text-sm font-bold text-ink no-underline hover:text-brand">
                      <span className="truncate">{project.name}</span><span className="shrink-0 font-mono text-[10px] font-medium text-muted">{project.code}</span><ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" aria-hidden="true" />
                    </Link>
                    <p className="mt-1 text-xs text-muted">{project.projects.length} project assignment{project.projects.length === 1 ? "" : "s"} · {assignedModuleCount} module{assignedModuleCount === 1 ? "" : "s"} · {project.tests.length} more assignment{project.tests.length === 1 ? "" : "s"}</p>
                  </div>
                  <Link href={`/projects/${project.id}`} className="ui-btn-secondary min-h-9 px-3 text-xs no-underline">Open project <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>
                </div>
                {moduleWork.size > 0 && <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {[...moduleWork.values()].map((assignment) => <Link key={`${assignment.moduleId}:${assignment.department}`} href={`/projects/${project.id}#modules`} className="group flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-2/60 px-3 py-2.5 no-underline transition hover:border-brand/30 hover:bg-brand-soft/20">
                    <span className="min-w-0"><span className="block truncate text-xs font-semibold text-ink group-hover:text-brand">{assignment.moduleName}</span><span className="mt-0.5 block font-mono text-[10px] text-muted">{assignment.moduleCode} · {assignment.department.replaceAll("_", " ")}</span></span>
                    <span className="flex shrink-0 items-center gap-2"><StatusBadge value={assignment.status} label={formatStatus(assignment.status)} />{assignment.dueDate && <span className="hidden text-[10px] text-muted sm:inline">{assignment.dueDate}</span>}</span>
                  </Link>)}
                </div>}
                {project.tests.length > 0 && <div className="mt-3 rounded-xl border border-brand/15 bg-brand-soft/35 p-3">
                  <div className="mb-2 flex items-center justify-between gap-2"><p className="text-[11px] font-semibold uppercase tracking-wide text-brand">Assignments</p><Link href="/assignments" className="ui-link text-[11px]">Open assignments</Link></div>
                  <div className="space-y-2">{project.tests.slice(0, 3).map((assignment) => <Link key={assignment.publicId} href={assignmentDetailHref(assignment.publicId)} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface/80 px-3 py-2 no-underline transition hover:bg-white">
                    <span className="min-w-0"><span className="block truncate text-xs font-semibold text-ink">{assignment.scope === "PROJECT" ? "Whole project" : assignment.moduleName}</span><span className="mt-0.5 block truncate text-[10px] text-muted">{assignment.testTypes.map((type) => testingTypeLabels[type]).join(" · ")}</span></span>
                    <span className="flex shrink-0 items-center gap-2">{assignment.dueDate && <span className={`text-[10px] font-semibold ${dueState(assignment.dueDate).urgent ? "text-rose-700" : "text-muted"}`}>{dueState(assignment.dueDate).label}</span>}<StatusBadge value={assignment.status} label={formatStatus(assignment.status)} /></span>
                  </Link>)}</div>
                </div>}
              </article>;
            })}
          </div>}
        </section>

        <section className="ui-card overflow-hidden">
          <header className="flex items-center gap-3 border-b border-line px-5 py-4">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-50 text-amber-700"><CalendarClock className="h-4 w-4" aria-hidden="true" /></span>
            <div><h2 className="text-base font-bold text-ink">Coming up</h2><p className="mt-0.5 text-xs text-muted">Overdue and next 7 days</p></div>
          </header>
          {dueSoon.length === 0 ? <div className="p-5"><div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-sm text-emerald-900"><CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />No deadlines coming up.</div></div> : <ul className="divide-y divide-line">
            {dueSoon.map((item) => {
              const state = dueState(item.date);
              return <li key={item.key}><Link href={item.href} className="group flex items-start gap-3 px-5 py-3.5 no-underline transition hover:bg-brand-soft/10">
                <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${state.urgent ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-700"}`}>{state.urgent ? <TriangleAlert className="h-4 w-4" aria-hidden="true" /> : <CalendarClock className="h-4 w-4" aria-hidden="true" />}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold text-ink group-hover:text-brand">{item.label}</span><span className="mt-0.5 block truncate text-[11px] text-muted">{item.projectName} · {item.date}</span><span className={`mt-1 block text-[11px] font-semibold ${state.urgent ? "text-rose-700" : "text-amber-700"}`}>{state.label}</span></span>
                <ArrowRight className="mt-2 h-3.5 w-3.5 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand" aria-hidden="true" />
              </Link></li>;
            })}
          </ul>}
          <div className="border-t border-line p-4"><Link href="/assignments" className="ui-btn-secondary w-full justify-center no-underline">View assignments <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link></div>
        </section>
      </div>
    </main>
  );
}

function MyDashboardSkeleton() {
  return <main className="space-y-6" aria-busy="true" aria-label="Loading dashboard"><div className="h-24 animate-pulse rounded-3xl bg-slate-900/10" /><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((item) => <div key={item} className="ui-card h-24 animate-pulse" />)}</div><div className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,0.85fr)]"><div className="ui-card h-[460px] animate-pulse" /><div className="ui-card h-[460px] animate-pulse" /></div></main>;
}

export default function MyDashboardPage() {
  return <Suspense fallback={<MyDashboardSkeleton />}><MyDashboardContent /></Suspense>;
}
