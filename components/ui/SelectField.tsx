"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Loader2 } from "lucide-react";
import { resolveFieldState, type FieldState } from "./TextField";
import { shouldDropdownOpenAbove } from "./dropdown-placement";

export type SelectOption = {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
};

type Props = {
  name: string;
  label: string;
  options: SelectOption[];
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  hint?: string;
  error?: string;
  success?: string;
  state?: FieldState;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  containerClassName?: string;
  id?: string;
  hideLabel?: boolean;
  portalMenu?: boolean;
  portalMenuWidth?: number;
  wrapOptionLabels?: boolean;
};

const triggerClasses: Record<FieldState, string> = {
  idle: "border-line bg-surface text-ink hover:border-brand/35 focus-visible:border-brand focus-visible:ring-brand/15",
  active: "border-brand bg-surface text-ink ring-4 ring-brand/10",
  loading: "border-line bg-surface-2 text-muted cursor-wait",
  failed: "border-danger/60 bg-danger-soft/30 text-ink focus-visible:border-danger focus-visible:ring-danger/10",
  successful: "border-emerald-400 bg-emerald-50/50 text-ink focus-visible:border-emerald-500 focus-visible:ring-emerald-100",
  disabled: "border-line/80 bg-surface-2 text-muted cursor-not-allowed opacity-80",
};

export function SelectField({
  name,
  label,
  options,
  defaultValue,
  value,
  onValueChange,
  placeholder = "Select an option",
  hint,
  error,
  success,
  state,
  disabled,
  required,
  className = "",
  containerClassName = "",
  id,
  hideLabel = false,
  portalMenu = false,
  portalMenuWidth,
  wrapOptionLabels = false,
}: Props) {
  const generatedId = useId();
  const controlId = id ?? `select-${generatedId}`;
  const listId = `${controlId}-listbox`;
  const messageId = `${controlId}-message`;
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [openAbove, setOpenAbove] = useState(false);
  const [portalPosition, setPortalPosition] = useState<{ left: number; top: number; width: number; maxHeight: number } | null>(null);
  const [internal, setInternal] = useState(defaultValue ?? "");
  const selectedValue = value !== undefined ? value : internal;
  const resolved = resolveFieldState({ state, error, success, disabled });
  const isDisabled = disabled || resolved === "disabled" || resolved === "loading";
  const selected = useMemo(
    () => options.find((option) => option.value === selectedValue) ?? null,
    [options, selectedValue],
  );
  const message = error || success || hint;

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    const updatePlacement = () => {
      const trigger = triggerRef.current;
      if (portalMenu && trigger) {
        const rect = trigger.getBoundingClientRect();
        const gap = 8;
        const roomAbove = Math.max(0, rect.top - gap * 2);
        const roomBelow = Math.max(0, window.innerHeight - rect.bottom - gap * 2);
        const opensAbove = roomBelow < 256 && roomAbove > roomBelow;
        const maxHeight = Math.max(48, Math.min(240, opensAbove ? roomAbove : roomBelow));
        const width = Math.min(Math.max(rect.width, portalMenuWidth ?? rect.width), window.innerWidth - gap * 2);
        setOpenAbove(opensAbove);
        setPortalPosition({
          left: Math.max(gap, Math.min(rect.left, window.innerWidth - width - gap)),
          top: opensAbove ? Math.max(gap, rect.top - maxHeight - gap) : rect.bottom + gap,
          width,
          maxHeight,
        });
        return;
      }
      setOpenAbove(shouldDropdownOpenAbove(trigger, 256));
    };
    updatePlacement();
    window.addEventListener("resize", updatePlacement);
    window.addEventListener("scroll", updatePlacement, true);
    return () => {
      window.removeEventListener("resize", updatePlacement);
      window.removeEventListener("scroll", updatePlacement, true);
    };
  }, [open, options.length, portalMenu]);

  function select(next: string) {
    if (value === undefined) setInternal(next);
    onValueChange?.(next);
    setOpen(false);
  }

  const menu = <div
    ref={menuRef}
    id={listId}
    role="listbox"
    aria-label={label}
    style={portalMenu && portalPosition ? {
      position: "fixed",
      left: portalPosition.left,
      top: portalPosition.top,
      width: portalPosition.width,
      maxHeight: portalPosition.maxHeight,
    } : undefined}
    className={`${portalMenu ? "z-[400]" : `absolute z-50 w-full ${openAbove ? "bottom-full mb-2" : "top-full mt-2"}`} overflow-hidden rounded-xl border border-line bg-surface shadow-lg shadow-slate-900/8 transition-all duration-200 ease-out ${
      open ? "pointer-events-auto translate-y-0 opacity-100" : `pointer-events-none ${openAbove ? "translate-y-1" : "-translate-y-1"} opacity-0`
    }`}
  >
    <div className="overflow-y-auto p-1.5" style={portalMenu && portalPosition ? { maxHeight: portalPosition.maxHeight } : { maxHeight: 240 }}>
      {options.length === 0 ? (
        <div className="px-3 py-2.5 text-sm text-muted">No options available</div>
      ) : (
        options.map((option) => {
          const isSelected = option.value === selectedValue;
          return (
            <button
              key={option.value || "__empty__"}
              type="button"
              role="option"
              aria-selected={isSelected}
              disabled={option.disabled}
              onClick={() => select(option.value)}
              className={`flex w-full items-start justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors duration-150 ${
                isSelected ? "bg-brand-soft text-brand" : "text-ink hover:bg-soft"
              } disabled:cursor-not-allowed disabled:opacity-50`}
            >
              <span className="min-w-0">
                <span className={`block text-sm font-medium ${wrapOptionLabels ? "whitespace-normal break-words" : "truncate"}`}>{option.label}</span>
                {option.description && <span className="mt-0.5 block text-xs text-muted">{option.description}</span>}
              </span>
              {isSelected && <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />}
            </button>
          );
        })
      )}
    </div>
  </div>;

  return (
    <div ref={rootRef} className={containerClassName}>
      {!hideLabel && <label htmlFor={controlId} className="ui-label">
        {label}
        {required && <span className="ml-1 text-danger" aria-hidden="true">*</span>}
      </label>}
      <input type="hidden" name={name} value={selectedValue} />
      <div className="relative">
        <button
          ref={triggerRef}
          id={controlId}
          type="button"
          role="combobox"
          aria-label={hideLabel ? label : undefined}
          aria-controls={listId}
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-invalid={resolved === "failed" ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          disabled={isDisabled}
          onClick={() => setOpen((v) => !v)}
          className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm shadow-xs outline-none transition-all duration-200 ease-out focus-visible:ring-4 disabled:pointer-events-none ${triggerClasses[resolved]} ${className}`}
        >
          <span className={`block truncate ${selected ? "text-ink" : "text-muted"}`}>
            {selected?.label ?? placeholder}
          </span>
          {resolved === "loading" ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted" aria-hidden="true" />
          ) : (
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-muted transition-transform duration-200 ${open ? "rotate-180 text-brand" : ""}`}
              aria-hidden="true"
            />
          )}
        </button>

        {portalMenu ? (open ? createPortal(menu, document.body) : null) : menu}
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
