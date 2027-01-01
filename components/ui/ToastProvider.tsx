"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { CheckCircle2, CircleAlert, Info, X } from "lucide-react";
import type { ActionState } from "../../lib/action-state";

type ToastTone = "success" | "error" | "info";
type ToastItem = { id: number; message: string; tone: ToastTone };
type ToastContextValue = { pushToast: (message: string, tone?: ToastTone) => void };

const ToastContext = createContext<ToastContextValue | null>(null);

function ToastCard({ toast, onDismiss }: { toast: ToastItem; onDismiss: (id: number) => void }) {
  const [paused, setPaused] = useState(false);
  const [remaining, setRemaining] = useState(5000);
  const startedAt = useRef(0);
  const Icon = toast.tone === "success" ? CheckCircle2 : toast.tone === "error" ? CircleAlert : Info;
  const toneClasses = toast.tone === "success"
    ? "border-emerald-200 bg-surface text-ink"
    : toast.tone === "error"
      ? "border-rose-200 bg-surface text-ink"
      : "border-sky-200 bg-surface text-ink";
  const iconClasses = toast.tone === "success" ? "text-emerald-600" : toast.tone === "error" ? "text-rose-600" : "text-sky-600";

  useEffect(() => {
    if (paused) return;
    startedAt.current = Date.now();
    const timer = window.setTimeout(() => onDismiss(toast.id), remaining);
    return () => window.clearTimeout(timer);
  }, [onDismiss, paused, remaining, toast.id]);

  function pauseTimer() {
    if (paused) return;
    setRemaining((value) => Math.max(0, value - (Date.now() - startedAt.current)));
    setPaused(true);
  }

  return (
    <div
      role={toast.tone === "error" ? "alert" : "status"}
      aria-live={toast.tone === "error" ? "assertive" : "polite"}
      aria-atomic="true"
      onMouseEnter={pauseTimer}
      onMouseLeave={() => setPaused(false)}
      onFocus={pauseTimer}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false); }}
      className={`overflow-hidden rounded-2xl border shadow-xl shadow-slate-950/10 ${toneClasses}`}
    >
      <div className="flex items-start gap-3 px-4 py-3.5">
        <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${iconClasses}`} aria-hidden="true" />
        <p className="min-w-0 flex-1 text-sm leading-5">{toast.message}</p>
        <button type="button" onClick={() => onDismiss(toast.id)} aria-label="Dismiss notification" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-soft hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="h-1 bg-slate-100" aria-hidden="true">
        <div key={`${toast.id}-${remaining}`} className="h-full origin-left animate-toast-progress bg-brand" style={{ animationDuration: `${remaining}ms`, animationPlayState: paused ? "paused" : "running" }} />
      </div>
    </div>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const pushToast = useCallback((message: string, tone: ToastTone = "success") => {
    const cleanMessage = message.trim();
    if (!cleanMessage) return;
    const id = nextId.current++;
    setToasts((current) => [...current.filter((toast) => toast.message !== cleanMessage), { id, message: cleanMessage, tone }].slice(-3));
  }, []);
  const dismissToast = useCallback((id: number) => setToasts((current) => current.filter((toast) => toast.id !== id)), []);

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <ol aria-label="Notifications" className="pointer-events-none fixed right-4 top-4 z-[300] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-3 sm:right-6 sm:top-6">
        {toasts.map((toast) => <li key={toast.id} className="pointer-events-auto"><ToastCard toast={toast} onDismiss={dismissToast} /></li>)}
      </ol>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside ToastProvider.");
  return context;
}

export function ActionStateToast({ state }: { state: ActionState }) {
  const { pushToast } = useToast();
  const handledState = useRef<ActionState | null>(null);
  useEffect(() => {
    if (!state.message || handledState.current === state) return;
    handledState.current = state;
    pushToast(state.message, state.ok ? "success" : "error");
  }, [pushToast, state]);
  return null;
}
