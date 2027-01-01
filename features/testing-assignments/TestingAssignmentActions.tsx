"use client";

import { ActionForm } from "../../components/ui/ActionForm";
import { TextAreaField } from "../../components/ui/TextAreaField";
import type { TestingAssignmentRow } from "../../lib/data/testing-assignments";
import { publishTestingReportAction, reviewTestingAssignmentAction, startTestingAssignmentAction } from "./actions";
import { TestingReportModal } from "./TestingReportModal";
import { LocalTestingRunButton } from "./LocalTestingRunButton";

function ReviewControls({ assignment }: { assignment: TestingAssignmentRow }) {
  return <div className="grid min-w-52 gap-2 sm:grid-cols-2">
    <ActionForm action={reviewTestingAssignmentAction} submitLabel="Approve" size="sm" className="flex flex-col gap-2">
      <input type="hidden" name="assignmentId" value={assignment.id} />
      <input type="hidden" name="decision" value="APPROVED" />
      <TextAreaField id={`review-approve-${assignment.id}`} name="note" label="Review note (optional)" maxLength={4000} rows={2} />
    </ActionForm>
    <ActionForm action={reviewTestingAssignmentAction} submitLabel="Request changes" variant="secondary" size="sm" className="flex flex-col gap-2">
      <input type="hidden" name="assignmentId" value={assignment.id} />
      <input type="hidden" name="decision" value="CHANGES_REQUESTED" />
      <TextAreaField id={`review-changes-${assignment.id}`} name="note" label="Changes needed" required maxLength={4000} rows={2} />
    </ActionForm>
  </div>;
}

export function TestingAssignmentActions({
  assignment,
  canReview,
  isWorker,
  showLocalRun = true,
}: {
  assignment: TestingAssignmentRow;
  canReview: boolean;
  isWorker: boolean;
  showLocalRun?: boolean;
}) {
  let controls: React.ReactNode;
  if (canReview && assignment.status === "UNDER_REVIEW") controls = <ReviewControls assignment={assignment} />;
  else if (isWorker && ["ASSIGNED", "CHANGES_REQUESTED"].includes(assignment.status)) controls = <div className="flex flex-wrap gap-2"><ActionForm action={startTestingAssignmentAction} submitLabel="Start work" pendingLabel="Starting…" size="sm"><input type="hidden" name="assignmentId" value={assignment.id} /></ActionForm><TestingReportModal assignmentId={assignment.id} branchName={assignment.branchName} /></div>;
  else if (isWorker && assignment.status === "IN_PROGRESS") controls = <TestingReportModal assignmentId={assignment.id} branchName={assignment.branchName} />;
  else if (canReview && assignment.status === "APPROVED" && assignment.latestSubmission) controls = <ActionForm action={publishTestingReportAction} submitLabel={assignment.latestSubmission.isPublished ? "Unpublish report" : "Publish report"} variant="secondary" size="sm"><input type="hidden" name="assignmentId" value={assignment.id} /><input type="hidden" name="submissionId" value={assignment.latestSubmission.id} /><input type="hidden" name="published" value={assignment.latestSubmission.isPublished ? "false" : "true"} /></ActionForm>;
  else controls = <span className="text-xs text-muted">{canReview && assignment.status === "APPROVED" ? "Approved" : "Waiting for update"}</span>;

  return <div className="flex flex-wrap items-center gap-2">
    {showLocalRun && (isWorker || canReview) && assignment.status !== "APPROVED" && <LocalTestingRunButton assignmentId={assignment.id} />}
    {controls}
  </div>;
}
