import { AlertTriangle, Check, Circle, Info, Loader2, X } from "lucide-react";

export type StatusTone = "neutral" | "success" | "warning" | "danger" | "info" | "loading";

// Single source of truth for status colors across the whole app.
// Values are matched case-insensitively with spaces/hyphens normalized to underscores.
const STATUS_TONES: Record<string, StatusTone> = {
  // Success / completed / active
  ACTIVE: "success",
  ENABLED: "success",
  APPROVED: "success",
  COMPLETED: "success",
  PASS: "success",
  PASSED: "success",
  FINAL: "success",
  OK: "success",
  HEALTHY: "success",
  UP: "success",

  // Danger / blocked / rejected
  INACTIVE: "danger",
  DISABLED: "danger",
  FAIL: "danger",
  FAILED: "danger",
  REJECTED: "danger",
  CANCELLED: "danger",
  CANCELED: "danger",
  ERROR: "danger",
  BLOCKED: "danger",
  CHANGES_REQUESTED: "danger",
  DOWN: "danger",

  // Warning / attention needed
  UNDER_REVIEW: "warning",
  PENDING: "warning",
  PENDING_APPROVAL: "warning",
  REVIEW: "warning",
  SKIPPED: "warning",
  WARNING: "warning",
  OVERDUE: "warning",
  DECLINED: "warning",

  // Loading / in-flight
  QUEUED: "loading",
  RUNNING: "loading",
  IN_PROGRESS: "loading",
  PROCESSING: "loading",
  SYNCING: "loading",
  SCHEDULED: "loading",

  // Informational / draft / archived
  NOT_STARTED: "info",
  ASSIGNED: "info",
  SUBMITTED: "info",
  DRAFT: "info",
  GENERATED: "info",
  EDITED: "info",
  ARCHIVED: "info",
  NOT_APPLICABLE: "info",
  LOCAL: "info",
  GIT: "info",
};

export function statusToneFor(value: string): StatusTone {
  const normalized = value.trim().toUpperCase().replace(/[\s-]+/g, "_");
  return STATUS_TONES[normalized] ?? "neutral";
}

// Shared chart/indicator colors so every status uses the same hue everywhere.
export const STATUS_TONE_BAR_CLASS: Record<StatusTone, string> = {
  success: "bg-emerald-500",
  danger: "bg-rose-500",
  warning: "bg-amber-500",
  loading: "bg-sky-500",
  info: "bg-sky-400",
  neutral: "bg-slate-400",
};

export const STATUS_TONE_TEXT_CLASS: Record<StatusTone, string> = {
  success: "text-emerald-600",
  danger: "text-rose-600",
  warning: "text-amber-600",
  loading: "text-sky-600",
  info: "text-sky-600",
  neutral: "text-muted",
};

export const STATUS_TONE_BOX_CLASS: Record<StatusTone, string> = {
  success: "border-emerald-200 bg-emerald-50/40",
  danger: "border-rose-200 bg-rose-50/40",
  warning: "border-amber-200 bg-amber-50/40",
  loading: "border-sky-200 bg-sky-50/40",
  info: "border-sky-200 bg-sky-50/40",
  neutral: "border-line bg-surface-2/60",
};

export function statusBarClass(value: string): string {
  return STATUS_TONE_BAR_CLASS[statusToneFor(value)];
}

const TONE_ICON = {
  success: Check,
  danger: X,
  warning: AlertTriangle,
  loading: Loader2,
  info: Info,
  neutral: Circle,
} as const;

type Props = {
  value: string;
  label?: string;
  pulse?: boolean;
};

export function StatusBadge({ value, label, pulse }: Props) {
  const tone = statusToneFor(value);
  const Icon = TONE_ICON[tone];
  const showPulse = pulse ?? tone === "loading";
  const toneClass = `ui-badge-${tone}`;

  return (
    <span className={`ui-badge ${toneClass}`}>
      <Icon
        className={`h-3 w-3 shrink-0 stroke-[2.5] ${showPulse ? "animate-pulse" : ""} ${
          tone === "loading" ? "animate-spin" : ""
        }`}
        aria-hidden="true"
      />
      {label ?? value}
    </span>
  );
}
