"use client";

import { AlertTriangle, CheckCircle2, Info, Loader2, XCircle } from "lucide-react";

export type AlertTone = "success" | "error" | "warning" | "info" | "loading";

const styles: Record<AlertTone, { wrap: string; icon: typeof CheckCircle2 }> = {
  success: {
    wrap: "border-emerald-200 bg-emerald-50 text-emerald-900",
    icon: CheckCircle2,
  },
  error: {
    wrap: "border-rose-200 bg-rose-50 text-rose-900",
    icon: XCircle,
  },
  warning: {
    wrap: "border-amber-200 bg-amber-50 text-amber-900",
    icon: AlertTriangle,
  },
  info: {
    wrap: "border-sky-200 bg-sky-50 text-sky-900",
    icon: Info,
  },
  loading: {
    wrap: "border-indigo-200 bg-indigo-50 text-indigo-900",
    icon: Loader2,
  },
};

type Props = {
  tone?: AlertTone;
  title?: string;
  children: React.ReactNode;
  className?: string;
};

export function StatusAlert({ tone = "info", title, children, className = "" }: Props) {
  const { wrap, icon: Icon } = styles[tone];
  return (
    <div
      role="status"
      aria-live="polite"
      className={`animate-scale-in flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-xs ${wrap} ${className}`}
    >
      <Icon
        className={`mt-0.5 h-4 w-4 shrink-0 ${tone === "loading" ? "animate-spin" : ""}`}
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        <div className={title ? "mt-0.5 opacity-90" : ""}>{children}</div>
      </div>
    </div>
  );
}
