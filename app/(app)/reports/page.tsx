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

export const metadata = { title: "Reports — TestHub" };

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

  const [reports, projects, testers] = await Promise.all([
    listReportsForUser(user, { projectId, status, authorId }),
    listProjectsForUser(user),
    isAdmin(user.role) ? listTesters() : Promise.resolve([]),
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
        <h2 className="text-base font-bold text-ink">{admin ? "All reports" : "Your reports and published team reports"}</h2>
        <RecordTable
          rows={reports.map((r) => ({
            id: r.id,
            title: r.title,
            meta: `#${r.id}${r.moduleName ? ` · ${r.moduleName}` : ""}`,
            projectName: r.projectName,
            authorName: r.authorName,
            status: r.status,
            publication: r.isPublished ? "Published to organization" : "Private draft",
            updatedAt: r.updatedAt.toISOString().slice(0, 19).replace("T", " "),
          }))}
          columns={columns.filter((c) => admin || c.key !== "authorName")}
          searchPlaceholder="Search reports by title, project, or status..."
          emptyTitle="No reports found"
          emptyDescription="Submitted reports and drafts will appear here."
          caption="Reports"
        />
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
