import { Check, Loader2, X } from "lucide-react";

type Tone = "neutral" | "success" | "warning" | "danger" | "info" | "loading";

const SUCCESS = ["PASS", "PASSED", "COMPLETED", "APPROVED", "ACTIVE", "ENABLED", "SUBMITTED"];
const DANGER = ["FAIL", "FAILED", "REJECTED", "CANCELLED", "ERROR", "BLOCKED", "CHANGES_REQUESTED"];
const WARNING = ["UNDER_REVIEW", "PENDING", "NOT_STARTED", "IN_PROGRESS", "REVIEW", "SKIPPED"];
const LOADING = ["QUEUED", "RUNNING", "PROCESSING", "SYNCING"];
const INFO = ["GENERATED", "EDITED", "DRAFT", "SCHEDULED", "NOT_APPLICABLE", "ARCHIVED"];

function toneFor(value: string): Tone {
  const v = value.toUpperCase().replaceAll(" ", "_");
  if (SUCCESS.includes(v)) return "success";
  if (DANGER.includes(v)) return "danger";
  if (LOADING.includes(v)) return "loading";
  if (WARNING.includes(v)) return "warning";
  if (INFO.includes(v)) return "info";
  return "neutral";
}

type Props = {
  value: string;
  label?: string;
  pulse?: boolean;
};

export function StatusBadge({ value, label, pulse }: Props) {
  const tone = toneFor(value);
  const showPulse = pulse ?? (tone === "loading" || tone === "danger");
  const toneClass = tone === "loading" ? "ui-badge-info" : `ui-badge-${tone}`;
  const dotColor =
    tone === "success"
      ? "bg-emerald-500"
      : tone === "danger"
        ? "bg-rose-500"
        : tone === "warning"
          ? "bg-amber-500"
          : tone === "info" || tone === "loading"
            ? "bg-sky-500"
            : "bg-indigo-500";

  return (
    <span className={`ui-badge ${toneClass}`}>
      {tone === "loading" ? (
        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
      ) : tone === "success" ? (
        <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
      ) : tone === "danger" ? (
        <X className="h-3 w-3 stroke-[3]" aria-hidden="true" />
      ) : (
        <span className="relative inline-flex h-2 w-2 shrink-0">
          {showPulse && (
            <span
              aria-hidden="true"
              className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-70 ${dotColor}`}
            />
          )}
          <span className={`relative inline-flex h-2 w-2 rounded-full ${dotColor}`} />
        </span>
      )}
      {label ?? value}
    </span>
  );
}
