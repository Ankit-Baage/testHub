"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";

const weekdayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const monthFormatter = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" });
const displayFormatter = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" });

function parseLocalDate(value: string): Date | null {
  const parts = value.split("-").map(Number);
  if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) return null;
  const [year, month, day] = parts;
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}

function toDateValue(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function DatePicker({ name, value, onChange, disabled = false }: {
  name: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const selectedDate = parseLocalDate(value);
  const [open, setOpen] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const initial = selectedDate ?? new Date();
    return new Date(initial.getFullYear(), initial.getMonth(), 1);
  });
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const calendarRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target) && !calendarRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onViewportChange = () => setOpen(false);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onViewportChange);
    window.addEventListener("scroll", onViewportChange, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onViewportChange);
      window.removeEventListener("scroll", onViewportChange, true);
    };
  }, [open]);

  const calendarDays = useMemo(() => {
    const firstOfMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
    const mondayOffset = (firstOfMonth.getDay() + 6) % 7;
    const start = new Date(firstOfMonth.getFullYear(), firstOfMonth.getMonth(), 1 - mondayOffset);
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
      return { date, value: toDateValue(date), inMonth: date.getMonth() === visibleMonth.getMonth() };
    });
  }, [visibleMonth]);

  return <div ref={rootRef} className="relative">
    <input type="hidden" name={name} value={value} />
    <div className="relative">
      <CalendarDays className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
      <button
        type="button"
        disabled={disabled}
        ref={triggerRef}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          if (!open) {
            const initial = selectedDate ?? new Date();
            setVisibleMonth(new Date(initial.getFullYear(), initial.getMonth(), 1));
            const bounds = triggerRef.current?.getBoundingClientRect();
            if (bounds) {
              const width = Math.min(304, window.innerWidth - 24);
              const left = Math.max(12, Math.min(bounds.right - width, window.innerWidth - width - 12));
              const below = bounds.bottom + 8;
              const top = below + 370 <= window.innerHeight ? below : Math.max(12, bounds.top - 378);
              setPosition({ top, left });
            }
          }
          setOpen((current) => !current);
        }}
        className="ui-input flex w-full items-center justify-between pl-10 text-left disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span className={value ? "text-ink" : "text-muted"}>{selectedDate ? displayFormatter.format(selectedDate) : "Choose a due date"}</span>
        {value && <span className="sr-only">Date selected</span>}
      </button>
    </div>
    {open && position && createPortal(<div ref={calendarRef} role="dialog" aria-label="Choose due date" style={{ position: "fixed", top: position.top, left: position.left, width: "min(19rem, calc(100vw - 1.5rem))" }} className="z-[300] rounded-2xl border border-line bg-surface p-3 shadow-xl shadow-slate-950/20">
      <div className="flex items-center justify-between gap-2 px-1 pb-2">
        <button type="button" onClick={() => setVisibleMonth((month) => new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label="Previous month" className="grid h-9 w-9 place-items-center rounded-xl text-muted hover:bg-soft hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"><ChevronLeft className="h-4 w-4" aria-hidden="true" /></button>
        <p className="text-sm font-semibold text-ink" aria-live="polite">{monthFormatter.format(visibleMonth)}</p>
        <button type="button" onClick={() => setVisibleMonth((month) => new Date(month.getFullYear(), month.getMonth() + 1, 1))} aria-label="Next month" className="grid h-9 w-9 place-items-center rounded-xl text-muted hover:bg-soft hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"><ChevronRight className="h-4 w-4" aria-hidden="true" /></button>
      </div>
      <div className="grid grid-cols-7 text-center">
        {weekdayLabels.map((label) => <span key={label} className="py-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted">{label}</span>)}
        {calendarDays.map(({ date, value: dayValue, inMonth }) => {
          const selected = dayValue === value;
          const today = dayValue === toDateValue(new Date());
          return <button
            key={dayValue}
            type="button"
            aria-label={displayFormatter.format(date)}
            aria-pressed={selected}
            onClick={() => { onChange(dayValue); setOpen(false); }}
            className={`mx-auto grid h-9 w-9 place-items-center rounded-xl text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${selected ? "bg-brand text-white" : inMonth ? "text-ink hover:bg-brand-soft hover:text-brand" : "text-muted/50 hover:bg-soft"} ${today && !selected ? "font-bold ring-1 ring-inset ring-brand/40" : ""}`}
          >{date.getDate()}</button>;
        })}
      </div>
      <div className="mt-2 flex justify-between border-t border-line pt-2">
        <button type="button" onClick={() => { onChange(""); setOpen(false); }} disabled={!value} className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium text-muted hover:bg-soft hover:text-ink disabled:opacity-40"><X className="h-3.5 w-3.5" aria-hidden="true" />Clear date</button>
        <button type="button" onClick={() => { const today = new Date(); onChange(toDateValue(today)); setVisibleMonth(new Date(today.getFullYear(), today.getMonth(), 1)); setOpen(false); }} className="min-h-9 rounded-lg px-2 text-xs font-semibold text-brand hover:bg-brand-soft">Today</button>
      </div>
    </div>, document.body)}
  </div>;
}
