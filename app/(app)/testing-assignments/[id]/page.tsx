import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft, ClipboardCheck } from "lucide-react";
import { ConnectivityFallback } from "../../../../components/ui/ConnectivityFallback";
import { PageHeader } from "../../../../components/ui/PageHeader";
import { LeadAssignmentCard } from "../../../../features/testing-assignments/TestingAssignmentsPanel";
import { isTechLead } from "../../../../config/auth";
import { requireUser } from "../../../../lib/auth/session";
import { listTestingAssignmentsForUser } from "../../../../lib/data/testing-assignments";

export const metadata = { title: "Testing Assignment Details — DevCrew" };

async function TestingAssignmentDetailContent({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (!isTechLead(user.role)) notFound();

  const { id: rawId } = await params;
  const assignmentId = Number(rawId);
  if (!Number.isSafeInteger(assignmentId) || assignmentId < 1) notFound();

  const assignments = await listTestingAssignmentsForUser(user);
  const assignment = assignments.find((item) => item.id === assignmentId);
  if (!assignment) notFound();

  return <main className="space-y-5">
    <PageHeader
      title={`Testing assignment #${assignment.id}`}
      description={`${assignment.projectName} (${assignment.projectCode})`}
      icon={ClipboardCheck}
      actions={<Link href="/testing-assignments" className="ui-btn-secondary min-h-10 px-4 text-sm no-underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to assignments</Link>}
    />
    <LeadAssignmentCard assignment={assignment} currentUserId={user.id} />
  </main>;
}

export default function TestingAssignmentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<ConnectivityFallback variant="page" cards={2} />}>
    <TestingAssignmentDetailContent params={params} />
  </Suspense>;
}
