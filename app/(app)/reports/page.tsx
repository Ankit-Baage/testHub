import Link from "next/link";
import { Suspense } from "react";
import { FileText } from "lucide-react";
import { PageHeader } from "../../../components/ui/PageHeader";
import { ConnectivityFallback } from "../../../components/ui/ConnectivityFallback";
import { RecordTable, type RecordColumn } from "../../../components/ui/RecordTable";
import { requireUser } from "../../../lib/auth/session";
import { SelectField } from "../../../components/ui/SelectField";
import { isAdmin } from "../../../config/auth";
import { listReportsForUser } from "../../../lib/data/reports";
import { listProjectsForUser } from "../../../lib/data/projects";
import { listTesters } from "../../../lib/data/team";
import { listPublishedTestingReportsForUser } from "../../../lib/data/testing-assignments";
import { testingTypeLabels } from "../../../lib/data/types";

export const metadata = { title: "Reports — DevCrew" };

type Props = { searchParams: Promise<{ projectId?: string; status?: string; authorId?: string }> };

const columns: RecordColumn[] = [
  { key: "title", header: "Report", kind: "link", href: "/reports/{id}", subKey: "meta" },
  { key: "projectName", header: "Project" },
  { key: "authorName", header: "Author" },
  { key: "status", header: "Status", kind: "status" },
  { key: "publication", header: "Sharing" },
  { key: "updatedAt", header: "Updated", kind: "datetime" },
];

async function ReportsContent({ searchParams }: Props) {
  const user = await requireUser();
  const sp = await searchParams;
  const projectId = sp.projectId && /^\d+$/.test(sp.projectId) ? Number(sp.projectId) : undefined;
  const status = sp.status?.trim() || undefined;
  const authorId = sp.authorId?.trim() || undefined;

  const [reports, projects, testers, publishedTestingReports] = await Promise.all([
    listReportsForUser(user, { projectId, status, authorId }),
    listProjectsForUser(user),
    isAdmin(user.role) ? listTesters() : Promise.resolve([]),
    listPublishedTestingReportsForUser(user.id),
  ]);

  const admin = isAdmin(user.role);

  return (
    <main className="space-y-6">
      <PageHeader
        title={admin ? "Report inbox" : "Reports"}
        description="Reports are versioned snapshots of manual results and selected automated runs. No fake metrics."
        icon={FileText}
        actions={<Link href="/reports/new" className="ui-btn-secondary">New report</Link>}
      />

      <section className="ui-card p-4">
        <h2 className="font-medium">Filters</h2>
        <form className="mt-3 grid gap-3 sm:grid-cols-4" method="get">
          <SelectField
            name="projectId"
            label="Project"
            defaultValue={projectId ? String(projectId) : ""}
            options={[{ value: "", label: "All projects" }, ...projects.map((p) => ({ value: String(p.id), label: p.name }))]}
          />
          <SelectField
            name="status"
            label="Status"
            defaultValue={status ?? ""}
            options={[{ value: "", label: "All statuses" }, ...["DRAFT", "SUBMITTED", "APPROVED", "CHANGES_REQUESTED"].map((s) => ({ value: s, label: s }))]}
          />
          {admin && (
            <SelectField
              name="authorId"
              label="Author"
              defaultValue={authorId ?? ""}
              options={[{ value: "", label: "All authors" }, ...testers.map((t) => ({ value: t.id, label: `${t.name} (${t.email})` }))]}
            />
          )}
          <div className="flex items-end">
            <button type="submit" className="ui-btn-secondary">Apply</button>
          </div>
        </form>
      </section>

      <section className="animate-enter space-y-3">
        <h2 className="text-base font-bold text-ink">{admin ? "All reports" : "Team reports"}</h2>
        <RecordTable
          rows={reports.map((r) => ({
            id: r.id,
            title: r.title,
            meta: `#${r.id}${r.moduleName ? ` · ${r.moduleName}` : ""}`,
            projectName: r.projectName,
            authorName: r.authorName,
            status: r.status,
            publication: r.isPublished ? "Published (official)" : "Team work (unpublished)",
            updatedAt: r.updatedAt.toISOString().slice(0, 19).replace("T", " "),
          }))}
          columns={columns}
          searchPlaceholder="Search reports by title, project, or status..."
          emptyTitle="No reports found"
          emptyDescription="Submitted reports and drafts will appear here."
          caption="Reports"
        />
      </section>

      <section className="animate-enter space-y-3">
        <div><h2 className="text-base font-bold text-ink">Published Testing Reports</h2><p className="mt-1 text-sm text-muted">Reports the tech lead has shared with everyone in the organization.</p></div>
        {publishedTestingReports.length === 0 ? <div className="ui-card p-4 text-sm text-muted">No testing reports have been published yet.</div> : <div className="grid gap-3">{publishedTestingReports.map((report) => <article key={report.id} className="ui-card p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold text-ink">{report.projectName} <span className="font-normal text-muted">· {report.scope === "PROJECT" ? "Whole project" : report.moduleName ?? "Module"}</span></h3><p className="mt-1 text-xs text-muted">By {report.testerName} · {report.createdAt.toISOString().slice(0, 10)}</p></div><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">Published</span></div>
          <div className="mt-3 flex flex-wrap gap-1.5">{report.testTypes.map((type) => <span key={type} className="rounded-full border border-brand/15 bg-brand-soft px-2 py-1 text-[11px] font-semibold text-brand">{testingTypeLabels[type]}</span>)}</div>
          <p className="mt-3 whitespace-pre-wrap text-sm text-ink">{report.summary}</p>{report.findings && <p className="mt-2 whitespace-pre-wrap text-sm text-muted">{report.findings}</p>}
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted">{report.branch && <span>Branch <code className="rounded bg-surface-2 px-1.5 py-0.5 text-ink">{report.branch}</code></span>}{report.commitSha && <span>Commit <code className="text-ink">{report.commitSha.slice(0, 8)}</code></span>}{report.reportUrl && <a href={report.reportUrl} target="_blank" rel="noreferrer noopener" className="text-brand underline">Open report / pull request</a>}</div>
        </article>)}</div>}
      </section>
    </main>
  );
}

export default function ReportsPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<ConnectivityFallback variant="table" rows={5} cols={5} />}>
      <ReportsContent searchParams={searchParams} />
    </Suspense>
  );
}
