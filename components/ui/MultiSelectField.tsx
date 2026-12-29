"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { shouldDropdownOpenAbove } from "./dropdown-placement";

export type MultiSelectOption = {
  value: string;
  label: string;
  description?: string;
};

export function MultiSelectField({
  name,
  label,
  options,
  placeholder = "Choose people",
}: {
  name: string;
  label: string;
  options: MultiSelectOption[];
  placeholder?: string;
}) {
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [openAbove, setOpenAbove] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    function closeOnOutside(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    const updatePlacement = () => setOpenAbove(shouldDropdownOpenAbove(triggerRef.current, 240));
    updatePlacement();
    window.addEventListener("resize", updatePlacement);
    return () => window.removeEventListener("resize", updatePlacement);
  }, [open, options.length]);

  const selectedOptions = options.filter((option) => selected.includes(option.value));
  const displayText = selectedOptions.length
    ? selectedOptions.length <= 2
      ? selectedOptions.map((option) => option.label).join(", ")
      : `${selectedOptions.length} members selected`
    : placeholder;

  function toggle(value: string) {
    setSelected((current) => current.includes(value)
      ? current.filter((item) => item !== value)
      : [...current, value]);
  }

  return (
    <div ref={rootRef}>
      <span id={`${id}-label`} className="ui-label">{label}</span>
      {selected.map((value) => <input key={value} type="hidden" name={name} value={value} />)}
      <div className="relative">
        <button
          ref={triggerRef}
          type="button"
          aria-labelledby={`${id}-label`}
          aria-controls={`${id}-listbox`}
          aria-expanded={open}
          aria-haspopup="listbox"
          onClick={() => setOpen((current) => !current)}
          className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm shadow-xs outline-none transition ${open ? "border-brand bg-surface ring-4 ring-brand/10" : "border-line bg-surface hover:border-brand/35 focus-visible:border-brand focus-visible:ring-4 focus-visible:ring-brand/10"}`}
        >
          <span className={`min-w-0 truncate ${selectedOptions.length ? "text-ink" : "text-muted"}`}>{displayText}</span>
          <ChevronDown className={`h-4 w-4 shrink-0 text-muted transition ${open ? "rotate-180 text-brand" : ""}`} aria-hidden="true" />
        </button>
        {open && (
          <div id={`${id}-listbox`} role="listbox" aria-labelledby={`${id}-label`} aria-multiselectable="true" className={`absolute inset-x-0 z-50 overflow-hidden rounded-xl border border-line bg-surface p-1.5 shadow-xl shadow-slate-900/12 ${openAbove ? "bottom-full mb-2" : "top-full mt-2"}`}>
            <div className="max-h-56 overflow-y-auto">
              {options.length === 0 ? (
                <p className="px-3 py-3 text-sm text-muted">No active members available.</p>
              ) : options.map((option) => {
                const isSelected = selected.includes(option.value);
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => toggle(option.value)}
                    className={`flex min-h-12 w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition ${isSelected ? "bg-brand-soft text-brand" : "text-ink hover:bg-soft"}`}
                  >
                    <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border ${isSelected ? "border-brand bg-brand text-white" : "border-line bg-surface"}`} aria-hidden="true">
                      {isSelected && <Check className="h-3.5 w-3.5" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{option.label}</span>
                      {option.description && <span className="mt-0.5 block truncate text-xs text-muted">{option.description}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
            {selectedOptions.length > 0 && (
              <div className="border-t border-line px-3 py-2 text-xs font-medium text-muted">
                {selectedOptions.length} selected
                <button type="button" onClick={() => setSelected([])} className="float-right font-semibold text-brand hover:text-brand-strong">Clear</button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
