"use client";

import { useCallback, useEffect, useRef } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { resolveFieldState, type FieldState } from "./TextField";

type Props = Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "className"> & {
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
  loading: "border-line bg-surface-2 text-muted cursor-wait",
  failed: "border-danger/60 bg-danger-soft/30 text-ink placeholder:text-muted/80 focus-visible:border-danger focus-visible:ring-danger/10",
  successful: "border-emerald-400 bg-emerald-50/50 text-ink placeholder:text-muted/80 focus-visible:border-emerald-500 focus-visible:ring-emerald-100",
  disabled: "border-line/80 bg-surface-2 text-muted cursor-not-allowed opacity-80",
};

export function TextAreaField({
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
  rows = 4,
  onChange,
  value,
  defaultValue,
  ...props
}: Props) {
  const resolved = resolveFieldState({ state, error, success, disabled });
  const message = error || success || hint;
  const messageId = id ? `${id}-message` : undefined;
  const isDisabled = disabled || resolved === "disabled" || resolved === "loading";
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const resizeToContent = useCallback(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${textarea.scrollHeight}px`;
    textarea.style.overflowY = "hidden";
  }, []);

  useEffect(() => {
    resizeToContent();
  }, [defaultValue, resizeToContent, value]);

  return (
    <div className={containerClassName}>
      <label htmlFor={id} className="ui-label">
        {label}
        {required && <span className="ml-1 text-danger" aria-hidden="true">*</span>}
      </label>
      <div className="relative">
        <textarea
          ref={textareaRef}
          id={id}
          rows={rows}
          value={value}
          defaultValue={defaultValue}
          disabled={isDisabled}
          required={required}
          aria-invalid={resolved === "failed" ? true : undefined}
          aria-busy={resolved === "loading" ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          className={`block w-full resize-y rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed shadow-xs outline-none transition-all duration-200 ease-out focus-visible:ring-4 disabled:pointer-events-none ${stateClasses[resolved]} ${className}`}
          onChange={(event) => {
            onChange?.(event);
            resizeToContent();
          }}
          {...props}
        />
        {resolved === "loading" && (
          <span className="pointer-events-none absolute right-3 top-3 text-muted">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          </span>
        )}
        {resolved === "successful" && (
          <span className="pointer-events-none absolute right-3 top-3 text-emerald-600">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
        {resolved === "failed" && (
          <span className="pointer-events-none absolute right-3 top-3 text-danger">
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
      </div>
      {message && (
        <p
          id={messageId}
          role={error ? "alert" : undefined}
          className={`mt-1.5 text-xs ${error ? "text-danger" : success ? "text-emerald-700" : "text-muted"}`}
        >
          {message}
        </p>
      )}
    </div>
  );
}
