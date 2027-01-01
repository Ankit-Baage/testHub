import { CalendarDays, ExternalLink, GitBranch, UserRound } from "lucide-react";
import { assignmentExecutionModeLabels } from "../../../lib/data/types";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { formatStatus } from "../../../lib/data/types";

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="min-w-0 rounded-xl border border-white/10 bg-white/[0.07] px-3.5 py-3">
    <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-white/55">{label}</p>
    <div className="mt-1.5 break-words text-xs font-medium leading-5 text-white/90">{children}</div>
  </div>;
}

export type TesterAssignmentBannerData = {
  projectName: string;
  projectCode: string;
  moduleName: string | null;
  moduleCode: string | null;
  sourceType: string | null;
  sourceLocation: string | null;
  assignedByName: string;
  executionMode: keyof typeof assignmentExecutionModeLabels;
  createdAt: Date;
  dueDate: string | null;
  branchName: string | null;
  status: string;
};

export function TesterAssignmentBanner({ assignment }: { assignment: TesterAssignmentBannerData }) {
  const workName = assignment.moduleName ?? "Whole project";
  const workCode = assignment.moduleCode;

  return <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-brand-navy-deep via-brand-navy to-brand-night p-4 text-white shadow-xl shadow-brand-navy-deep/10 sm:p-6">
    <div aria-hidden="true" className="pointer-events-none absolute -right-14 -top-16 h-48 w-48 rounded-full bg-brand/25 blur-3xl" />
    <div className="relative">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-white/55">Assigned work</p>
          <h2 className="mt-1.5 text-xl font-bold tracking-tight sm:text-2xl">{workName}</h2>
        </div>
        <StatusBadge value={assignment.status} label={formatStatus(assignment.status)} />
      </div>
      {workCode && <p className="mt-1 font-mono text-xs font-semibold text-white/65">{workCode}</p>}

      <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <Detail label="Project">{assignment.projectName}<span className="mt-0.5 block font-mono text-[11px] text-white/60">{assignment.projectCode}</span></Detail>
        <Detail label="Module">{workName}<span className="mt-0.5 block font-mono text-[11px] text-white/60">{workCode ?? "Project scope"}</span></Detail>
        <Detail label="Repository">{assignment.sourceLocation && (assignment.sourceType === "GIT" || assignment.sourceType === "GITHUB_URL")
          ? <a href={assignment.sourceLocation} target="_blank" rel="noreferrer noopener" className="inline-flex items-start gap-1.5 text-white underline decoration-white/35 underline-offset-2 hover:decoration-white"><span className="break-all">{assignment.sourceLocation}</span><ExternalLink className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" /></a>
          : assignment.sourceLocation || "Not configured"}</Detail>
        <Detail label="Assigned by"><span className="inline-flex items-center gap-1.5"><UserRound className="h-3.5 w-3.5 text-white/60" aria-hidden="true" />{assignment.assignedByName}</span></Detail>
        <Detail label="Run method"><span className="inline-flex items-center gap-1.5"><GitBranch className="h-3.5 w-3.5 text-white/60" aria-hidden="true" />{assignmentExecutionModeLabels[assignment.executionMode]}</span></Detail>
        <Detail label="Assigned date"><span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5 text-white/60" aria-hidden="true" />{assignment.createdAt.toISOString().slice(0, 10)}</span></Detail>
        <Detail label="Due date"><span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5 text-white/60" aria-hidden="true" />{assignment.dueDate ?? "Not set"}</span></Detail>
        {assignment.executionMode === "CI" && <Detail label="Assignment branch">{assignment.branchName || "Not configured"}</Detail>}
      </div>
    </div>
  </section>;
}
