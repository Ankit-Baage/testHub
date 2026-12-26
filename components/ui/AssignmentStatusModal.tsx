"use client";

import { useCallback, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { X } from "lucide-react";
import type { ActionState } from "../../lib/action-state";
import { assignmentOtherStatuses, formatStatus, type AssignmentStatus } from "../../lib/data/types";
import { ActionForm } from "./ActionForm";
import { SelectField } from "./SelectField";
import { StatusAlert } from "./StatusAlert";
import { StatusBadge } from "./StatusBadge";

function ModalSubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="ui-btn px-3 py-1.5 text-xs">
      {pending ? "Saving..." : "Save status"}
    </button>
  );
}

type Props = {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  assignmentId: number;
  currentStatus: AssignmentStatus;
  title?: string;
};

export function AssignmentStatusModal({
  action,
  assignmentId,
  currentStatus,
  title = "Change status",
}: Props) {
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const options = assignmentOtherStatuses(currentStatus);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleSuccess = useCallback(
    (message: string) => {
      setOpen(false);
      setToast(message || "Status updated.");
    },
    [],
  );

  return (
    <>
      {toast && (
        <StatusAlert tone="success" className="mt-2">
          {toast}
        </StatusAlert>
      )}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="ui-btn-secondary px-3 py-1.5 text-xs"
      >
        {title}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby={`change-status-${assignmentId}`}
        >
          <div
            className="animate-fade-in fixed inset-0 bg-ink/40 backdrop-blur-xs"
            onClick={close}
          />
          <div className="animate-scale-in relative z-10 w-full max-w-md rounded-2xl border border-line bg-surface p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id={`change-status-${assignmentId}`} className="text-base font-semibold text-ink">
                  {title}
                </h2>
                <p className="mt-1 flex items-center gap-2 text-sm text-muted">
                  Current status: <StatusBadge value={currentStatus} label={formatStatus(currentStatus)} />
                </p>
              </div>
              <button
                type="button"
                onClick={close}
                aria-label="Close"
                className="rounded-lg p-1 text-muted hover:bg-soft hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <ActionForm
              action={action}
              submitLabel="Save status"
              pendingLabel="Saving..."
              onSuccess={handleSuccess}
              hideSubmitButton
              className="mt-4 space-y-3"
            >
              <input type="hidden" name="assignmentId" value={assignmentId} />
              <SelectField
                name="status"
                label="New status"
                required
                defaultValue=""
                placeholder="Select new status"
                options={options.map((status) => ({
                  value: status,
                  label: formatStatus(status),
                }))}
              />
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={close}
                  className="ui-btn-secondary px-3 py-1.5 text-xs"
                >
                  Cancel
                </button>
                <ModalSubmitButton />
              </div>
            </ActionForm>
          </div>
        </div>
      )}
    </>
  );
}
