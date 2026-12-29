"use client";

import { useActionState, useEffect, useRef, useState } from "react";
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
  onSuccess?: (message: string) => void;
  hideSubmitButton?: boolean;
  confirmMessage?: string;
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
  onSuccess,
  hideSubmitButton = false,
  confirmMessage,
}: Props) {
  const [state, formAction, pending] = useActionState(action, idleActionState);
  const [dismissedState, setDismissedState] = useState<ActionState | null>(null);
  const handledState = useRef<ActionState | null>(null);
  const visible = Boolean(state.message) && dismissedState !== state;

  useEffect(() => {
    if (!state.ok || !state.message || handledState.current === state) return;
    handledState.current = state;
    onSuccess?.(state.message);
  }, [state, onSuccess]);

  useEffect(() => {
    if (!visible || !state.ok) return;
    const timer = window.setTimeout(() => setDismissedState(state), 4000);
    return () => window.clearTimeout(timer);
  }, [visible, state]);

  return (
    <form
      action={formAction}
      className={className}
      onSubmit={(event) => {
        if (confirmMessage && !window.confirm(confirmMessage)) event.preventDefault();
      }}
    >
      <fieldset disabled={pending} className="contents">
        {children}
      </fieldset>
      {visible && state.message && (
        <StatusAlert tone={state.ok ? "success" : "error"} className="mt-3">
          {state.message}
        </StatusAlert>
      )}
      {!hideSubmitButton && (
        <div className={size === "sm" ? "" : "pt-1"}>
          <button type="submit" disabled={pending} className={buttonClass(variant, size)}>
            {pending && <Spinner size="xs" label="Saving" />}
            {pending ? pendingLabel : submitLabel}
          </button>
        </div>
      )}
    </form>
  );
}
