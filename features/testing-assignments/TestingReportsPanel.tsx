import Link from "next/link";
import { ArrowUpRight, ClipboardCheck } from "lucide-react";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { testingTypeLabels } from "../../lib/data/types";
import type { TestingAssignmentRow } from "../../lib/data/testing-assignments";
import type { PublishedTestingReportRow } from "../../lib/data/testing-assignments";

export function TestingReportsPanel({ assignments, publishedReports = [] }: { assignments: TestingAssignmentRow[]; publishedReports?: PublishedTestingReportRow[] }) {
  const visibleAssignments = assignments.filter((assignment) => assignment.latestSubmission && !assignment.latestSubmission.isPublished);
  return <section className="ui-card overflow-hidden">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
      <div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-soft text-brand"><ClipboardCheck className="h-4 w-4" aria-hidden="true" /></span><div><h2 className="text-base font-bold text-ink">Testing Reports</h2><p className="mt-1 text-sm text-muted">Submitted reports and automated results for this project.</p></div></div>
      <Link href="/testing-assignments" className="ui-link text-sm">Open testing assignments</Link>
    </header>
    {visibleAssignments.length === 0 && publishedReports.length === 0 ? <p className="p-5 text-sm text-muted">No testing reports have been submitted for this project yet.</p> : <div className="divide-y divide-line">
      {publishedReports.map((report) => <article key={`published-${report.id}`} className="px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-sm font-semibold text-ink">{report.scope === "PROJECT" ? "Whole project" : report.moduleName ?? "Module"}</h3><p className="mt-1 text-xs text-muted">Published report · {report.testerName} · {report.createdAt.toISOString().slice(0, 10)}</p></div><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">Published</span></div>
        <div className="mt-3 flex flex-wrap gap-1.5">{report.testTypes.map((type) => <span key={type} className="rounded-full border border-brand/15 bg-brand-soft px-2 py-1 text-[11px] font-semibold text-brand">{testingTypeLabels[type]}</span>)}</div>
        <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-ink">{report.summary}</p>{report.findings && <p className="mt-2 whitespace-pre-wrap text-sm text-muted">{report.findings}</p>}
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted">{report.branch && <span>Branch <code className="rounded bg-surface-2 px-1.5 py-0.5 text-ink">{report.branch}</code></span>}{report.commitSha && <span>Commit <code className="text-ink">{report.commitSha.slice(0, 8)}</code></span>}{report.reportUrl && <a href={report.reportUrl} target="_blank" rel="noreferrer noopener" className="ui-link inline-flex items-center gap-1">Open report / pull request <ArrowUpRight className="h-3 w-3" aria-hidden="true" /></a>}</div>
      </article>)}
      {visibleAssignments.map((assignment) => {
        const report = assignment.latestSubmission;
        if (!report) return null;
        return <article key={report.id} className="px-4 py-4 sm:px-5">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-sm font-semibold text-ink">{assignment.scope === "PROJECT" ? "Whole project" : `${assignment.moduleName} (${assignment.moduleCode})`}</h3><p className="mt-1 text-xs text-muted">Submitted by {assignment.testerName} · {report.createdAt.toISOString().slice(0, 10)}</p></div><div className="flex items-center gap-2"><StatusBadge value={assignment.status} />{report.isPublished && <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">Published</span>}</div></div>
          <div className="mt-3 flex flex-wrap gap-1.5">{assignment.testTypes.map((type) => <span key={type} className="rounded-full border border-brand/15 bg-brand-soft px-2 py-1 text-[11px] font-semibold text-brand">{testingTypeLabels[type]}</span>)}</div>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-ink">{report.summary}</p>
          {report.findings && <p className="mt-2 whitespace-pre-wrap text-sm text-muted">{report.findings}</p>}
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted">{report.branch && <span>Branch <code className="rounded bg-surface-2 px-1.5 py-0.5 text-ink">{report.branch}</code></span>}{report.commitSha && <span>Commit <code className="text-ink">{report.commitSha.slice(0, 8)}</code></span>}{report.reportUrl && <a href={report.reportUrl} target="_blank" rel="noreferrer noopener" className="ui-link inline-flex items-center gap-1">Open report / pull request <ArrowUpRight className="h-3 w-3" aria-hidden="true" /></a>}</div>
        </article>;
      })}
    </div>}
  </section>;
}
