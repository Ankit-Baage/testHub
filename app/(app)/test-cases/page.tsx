import { Suspense } from "react";
import { ListChecks } from "lucide-react";
import { PageHeader } from "../../../components/ui/PageHeader";
import { ConnectivityFallback } from "../../../components/ui/ConnectivityFallback";
import { requireUser } from "../../../lib/auth/session";
import { listTestCasesForUser } from "../../../lib/data/test-cases";
import { listProjectsForUser } from "../../../lib/data/projects";
import { TestCasesFilter } from "../../../features/test-cases/TestCasesFilter";
import { TestCasesTable } from "../../../features/test-cases/TestCasesTable";

export const metadata = { title: "Test Cases — DevCrew" };

type Props = { searchParams: Promise<{ projectId?: string }> };

async function TestCasesContent({ searchParams }: Props) {
  const user = await requireUser();
  const sp = await searchParams;
  const projectId = sp.projectId && /^\d+$/.test(sp.projectId) ? Number(sp.projectId) : undefined;
  const [cases, projects] = await Promise.all([
    listTestCasesForUser(user, { projectId }),
    listProjectsForUser(user),
  ]);

  return (
    <main className="space-y-6">
      <PageHeader
        title="Test cases"
        description="Test cases and tester-authored work are visible to active members of the organization. Create new cases from a project page."
        icon={ListChecks}
      />

      <TestCasesFilter
        key={projectId ?? ""}
        currentProjectId={projectId}
        projects={projects.map((p) => ({ id: p.id, name: p.name, code: p.code }))}
      />

      <div className="animate-enter">
        <TestCasesTable
          cases={cases.map((tc) => ({
            id: tc.id,
            title: tc.title,
            projectId: tc.projectId,
            projectName: tc.projectName,
            moduleName: tc.moduleName,
            testType: tc.testType,
            priority: tc.priority,
            status: tc.status,
            isPublished: tc.isPublished,
            updatedAt: tc.updatedAt.toISOString().slice(0, 10),
          }))}
        />
      </div>
    </main>
  );
}

export default function TestCasesPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<ConnectivityFallback variant="table" rows={6} cols={7} />}>
      <TestCasesContent searchParams={searchParams} />
    </Suspense>
  );
}
