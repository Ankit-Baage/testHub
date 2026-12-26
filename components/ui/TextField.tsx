import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";

export type FieldState = "idle" | "active" | "loading" | "failed" | "successful" | "disabled";

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "size" | "className"> & {
  label: string;
  hint?: string;
  error?: string;
  success?: string;
  state?: FieldState;
  className?: string;
  containerClassName?: string;
};

const stateClasses: Record<FieldState, string> = {
  idle: "border-line bg-surface text-ink placeholder:text-muted/80 hover:border-brand/35 focus-visible:border-brand focus-visible:ring-brand/15",
  active: "border-brand bg-surface text-ink placeholder:text-muted/80 ring-4 ring-brand/10",
  loading: "border-line bg-surface-2 text-muted cursor-wait pr-10",
  failed: "border-danger/60 bg-danger-soft/30 text-ink placeholder:text-muted/80 focus-visible:border-danger focus-visible:ring-danger/10",
  successful: "border-emerald-400 bg-emerald-50/50 text-ink placeholder:text-muted/80 focus-visible:border-emerald-500 focus-visible:ring-emerald-100",
  disabled: "border-line/80 bg-surface-2 text-muted cursor-not-allowed opacity-80",
};

export function resolveFieldState({
  state,
  error,
  success,
  disabled,
  pending,
}: {
  state?: FieldState;
  error?: string;
  success?: string;
  disabled?: boolean;
  pending?: boolean;
}): FieldState {
  if (state) return state;
  if (pending) return "loading";
  if (disabled) return "disabled";
  if (error) return "failed";
  if (success) return "successful";
  return "idle";
}

export function TextField({
  label,
  hint,
  error,
  success,
  state,
  className = "",
  containerClassName = "",
  id,
  disabled,
  required,
  ...props
}: Props) {
  const resolved = resolveFieldState({ state, error, success, disabled });
  const message = error || success || hint;
  const messageId = id ? `${id}-message` : undefined;
  const isDisabled = disabled || resolved === "disabled" || resolved === "loading";

  return (
    <div className={containerClassName}>
      <label htmlFor={id} className="ui-label">
        {label}
        {required && <span className="ml-1 text-danger" aria-hidden="true">*</span>}
      </label>
      <div className="relative">
        <input
          id={id}
          disabled={isDisabled}
          required={required}
          aria-invalid={resolved === "failed" ? true : undefined}
          aria-busy={resolved === "loading" ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          className={`w-full rounded-xl border px-3.5 py-2.5 text-sm shadow-xs outline-none transition-all duration-200 ease-out focus-visible:ring-4 disabled:pointer-events-none ${stateClasses[resolved]} ${className}`}
          {...props}
        />
        {resolved === "loading" && (
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          </span>
        )}
        {resolved === "successful" && (
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-emerald-600">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
        {resolved === "failed" && (
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-danger">
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
      </div>
      {message && (
        <p
          id={messageId}
          role={error ? "alert" : undefined}
          className={`mt-1.5 flex items-start gap-1.5 text-xs ${
            error ? "text-danger" : success ? "text-emerald-700" : "text-muted"
          }`}
        >
          {message}
        </p>
      )}
    </div>
  );
}
