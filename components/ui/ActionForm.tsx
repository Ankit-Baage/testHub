"use client";

import { useActionState } from "react";
import { idleActionState, type ActionState } from "../../lib/action-state";
import { Spinner } from "./Spinner";
import { StatusAlert } from "./StatusAlert";

type Props = {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  submitLabel: string;
  pendingLabel?: string;
  className?: string;
  variant?: "primary" | "secondary" | "danger";
  size?: "sm" | "md";
};

function buttonClass(variant: Props["variant"], size: Props["size"]): string {
  const sizeClass = size === "sm" ? "px-3 py-1.5 text-xs" : "";
  if (variant === "secondary") return `ui-btn-secondary ${sizeClass}`;
  if (variant === "danger") return `ui-btn-danger ${sizeClass}`;
  return `ui-btn ${sizeClass}`;
}

export function ActionForm({
  action,
  children,
  submitLabel,
  pendingLabel = "Saving...",
  className,
  variant = "primary",
  size = "md",
}: Props) {
  const [state, formAction, pending] = useActionState(action, idleActionState);

  return (
    <form action={formAction} className={className}>
      {children}
      {state.message && (
        <StatusAlert tone={state.ok ? "success" : "error"} className="mt-3">
          {state.message}
        </StatusAlert>
      )}
      <button type="submit" disabled={pending} className={buttonClass(variant, size)}>
        {pending && <Spinner size="xs" label="Saving" />}
        {pending ? pendingLabel : submitLabel}
      </button>
    </form>
  );
}
