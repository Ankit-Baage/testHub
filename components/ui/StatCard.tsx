import Link from "next/link";
import { ArrowUpRight, type LucideIcon } from "lucide-react";

type Props = {
  label: string;
  value: number | string;
  hint?: string;
  href: string;
  icon?: LucideIcon;
  tone?: "brand" | "success" | "info" | "warning";
};

const ICON_TONES: Record<NonNullable<Props["tone"]>, string> = {
  brand: "bg-soft text-brand ring-brand/10",
  success: "bg-success-soft text-success ring-emerald-600/10",
  info: "bg-info-soft text-info ring-sky-600/10",
  warning: "bg-warning-soft text-warning ring-amber-600/10",
};

export function StatCard({
  label,
  value,
  hint,
  href,
  icon: Icon,
  tone = "brand",
}: Props) {
  return (
    <Link
      href={href}
      className="ui-card ui-card-hover group relative flex flex-col justify-between overflow-hidden p-5 no-underline"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted">
          {label}
        </span>
        {Icon && (
          <span
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ring-1 transition group-hover:scale-105 ${ICON_TONES[tone]}`}
          >
            <Icon className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
        )}
      </div>

      <div className="mt-3 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <span className="block text-3xl font-bold tracking-tight text-ink tabular-nums">
            {value}
          </span>
          {hint && (
            <span className="mt-1 block truncate text-xs font-medium text-muted">
              {hint}
            </span>
          )}
        </div>
        <ArrowUpRight
          className="h-4 w-4 shrink-0 text-muted/60 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brand"
          aria-hidden="true"
        />
      </div>
    </Link>
  );
}
