"use client";

import { useActionState } from "react";
import { ArrowRight, FileText } from "lucide-react";
import { idleActionState, type ActionState } from "../../lib/action-state";
import { Spinner } from "./Spinner";
import { StatusAlert } from "./StatusAlert";

type Props = {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  className?: string;
  submitLabel?: string;
};

export function ReportForm({ action, children, className, submitLabel = "Submit report" }: Props) {
  const [state, formAction, pending] = useActionState(action, idleActionState);
  return (
    <form action={formAction} className={className}>
      <fieldset disabled={pending} className="contents">
        {children}
      </fieldset>
      {state.message && (
        <StatusAlert tone={state.ok ? "success" : "error"} className="mt-3">
          {state.message}
        </StatusAlert>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="submit" name="intent" value="draft" disabled={pending} className="ui-btn-secondary">
          {pending ? <Spinner size="xs" label="Saving" /> : <FileText className="h-4 w-4" aria-hidden="true" />}
          {pending ? "Saving..." : "Save draft"}
        </button>
        <button type="submit" name="intent" value="submit" disabled={pending} className="ui-btn">
          {pending && <Spinner size="xs" label="Submitting" />}
          {pending ? "Submitting..." : submitLabel}
          {!pending && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
        </button>
      </div>
    </form>
  );
}
