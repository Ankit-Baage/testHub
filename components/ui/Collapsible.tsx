"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";

type Props = {
  title: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
  meta?: React.ReactNode;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
};

/** Animated Tailwind disclosure that replaces native <details>/<summary>. */
export function Collapsible({
  title,
  children,
  defaultOpen = false,
  meta,
  icon,
  actions,
  className = "",
}: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = `collapsible-panel-${useId()}`;

  return (
    <div
      className={`overflow-hidden rounded-xl border border-line bg-surface-2/70 transition-colors duration-200 ${
        open ? "border-brand/25 bg-surface shadow-xs" : "hover:border-brand/20"
      } ${className}`}
    >
      <div className="flex items-center gap-2 pr-2">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls={panelId}
          className="flex min-w-0 flex-1 items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-soft/50"
        >
          <span className="flex min-w-0 items-center gap-2.5">
            {icon && <span className="shrink-0 text-brand">{icon}</span>}
            <span className="truncate text-xs font-semibold text-ink">{title}</span>
            {meta && <span className="shrink-0 text-[11px] font-medium text-muted">{meta}</span>}
          </span>
          <ChevronDown
            aria-hidden="true"
            className={`h-4 w-4 shrink-0 text-muted transition-transform duration-300 ease-out ${
              open ? "rotate-180 text-brand" : ""
            }`}
          />
        </button>
        {actions && <div className="shrink-0">{actions}</div>}
      </div>
      <div
        id={panelId}
        role="region"
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="overflow-hidden">
          <div className="border-t border-line px-4 py-3">{children}</div>
        </div>
      </div>
    </div>
  );
}
