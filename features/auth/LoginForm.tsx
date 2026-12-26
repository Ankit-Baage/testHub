"use client";

import Link from "next/link";
import { useActionState, useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  FlaskConical,
  Loader2,
  Lock,
  Mail,
  X,
} from "lucide-react";
import { loginWithStateAction, type LoginActionState } from "./actions";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TOAST_DURATION_MS = 5000;

type ToastItem = { id: number; message: string };

const initialLoginState: LoginActionState = {
  ok: false,
  message: "",
  email: "",
};

function validateEmail(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "Enter your email address";
  if (!EMAIL_PATTERN.test(trimmed)) return "Enter a valid email, like name@example.com";
  return "";
}

function validatePassword(value: string): string {
  return value ? "" : "Enter your password";
}

function BrandIllustration() {
  return (
    <svg
      viewBox="0 0 360 220"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-auto w-full max-w-[340px]"
      aria-hidden="true"
    >
      <rect x="16" y="16" width="328" height="188" rx="8" fill="#FFFFFF" stroke="#E2E8F0" />
      <rect x="16" y="16" width="328" height="36" rx="8" fill="#F1F5F9" />
      <circle cx="36" cy="34" r="5" fill="#CBD5E1" />
      <circle cx="52" cy="34" r="5" fill="#CBD5E1" />
      <circle cx="68" cy="34" r="5" fill="#CBD5E1" />
      <rect x="36" y="72" width="144" height="12" rx="4" fill="#E2E8F0" />
      <rect x="36" y="96" width="216" height="8" rx="4" fill="#F1F5F9" />
      <rect x="36" y="120" width="288" height="28" rx="8" fill="#F0FDF4" stroke="#BBF7D0" />
      <circle cx="54" cy="134" r="7" fill="#16A34A" />
      <path d="M50.5 134L53 136.5L57.5 131.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="70" y="130" width="128" height="8" rx="4" fill="#16A34A" fillOpacity="0.35" />
      <rect x="260" y="128" width="48" height="12" rx="4" fill="#16A34A" fillOpacity="0.2" />
      <rect x="36" y="158" width="288" height="28" rx="8" fill="#EEF2FF" stroke="#C7D2FE" />
      <circle cx="54" cy="172" r="7" fill="#4F46E5" />
      <path d="M50.5 172L53 174.5L57.5 169.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="70" y="168" width="160" height="8" rx="4" fill="#4F46E5" fillOpacity="0.3" />
      <rect x="260" y="166" width="48" height="12" rx="4" fill="#4F46E5" fillOpacity="0.2" />
    </svg>
  );
}

function ToastNotice({
  toast,
  onDismiss,
}: {
  toast: ToastItem;
  onDismiss: (id: number) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [remaining, setRemaining] = useState(TOAST_DURATION_MS);
  const remainingRef = useRef(TOAST_DURATION_MS);
  const startedAtRef = useRef<number | null>(null);
  const paused = hovered || focused;

  useEffect(() => {
    if (paused) {
      const startedAt = startedAtRef.current;
      if (startedAt !== null) {
        const nextRemaining = Math.max(0, remainingRef.current - (Date.now() - startedAt));
        remainingRef.current = nextRemaining;
        setRemaining(nextRemaining);
        startedAtRef.current = null;
      }
      return;
    }

    startedAtRef.current = Date.now();
    const interval = window.setInterval(() => {
      const startedAt = startedAtRef.current;
      if (startedAt === null) return;
      const nextRemaining = Math.max(0, remainingRef.current - (Date.now() - startedAt));
      setRemaining(nextRemaining);
      if (nextRemaining === 0) onDismiss(toast.id);
    }, 50);

    return () => window.clearInterval(interval);
  }, [onDismiss, paused, toast.id]);

  const progress = Math.max(0, Math.min(100, (remaining / TOAST_DURATION_MS) * 100));

  return (
    <li
      role="alert"
      aria-atomic="true"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}
      className="overflow-hidden rounded-[8px] border border-[#FECACA] bg-white shadow-[0_12px_32px_-12px_rgba(15,23,42,0.28)]"
    >
      <div className="flex min-h-[64px] items-start gap-3 px-3 py-2.5">
        <AlertCircle className="mt-1 h-5 w-5 shrink-0 text-[#DC2626]" aria-hidden="true" />
        <p className="flex-1 py-1 text-sm font-medium leading-5 text-[#1F2937]">{toast.message}</p>
        <button
          type="button"
          onClick={() => onDismiss(toast.id)}
          aria-label="Dismiss notification"
          className="grid min-h-[44px] min-w-[44px] shrink-0 place-items-center rounded-[8px] text-[#64748B] transition hover:bg-[#F1F5F9] hover:text-[#111827] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#4F46E5]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="h-1 bg-[#FEE2E2]" aria-hidden="true">
        <div className="h-full bg-[#DC2626]" style={{ width: `${progress}%` }} />
      </div>
    </li>
  );
}

function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <ol
      aria-label="Notifications"
      className="fixed left-1/2 top-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm -translate-x-1/2 flex-col gap-2 sm:left-auto sm:right-4 sm:translate-x-0"
    >
      {toasts.map((toast) => (
        <ToastNotice key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </ol>
  );
}

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginWithStateAction, initialLoginState);
  const [email, setEmail] = useState(state.email);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [emailError, setEmailError] = useState(false);
  const [passwordError, setPasswordError] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextToastId = useRef(0);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const dismissToast = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const addToast = useCallback((message: string) => {
    setToasts((current) => {
      if (current.some((toast) => toast.message === message)) return current;
      const next = [...current, { id: ++nextToastId.current, message }];
      return next.slice(-3);
    });
  }, []);

  useEffect(() => {
    if (state.errorCode && state.message) addToast(state.message);
  }, [addToast, state.errorCode, state.message]);

  const emailValid = emailTouched && !emailError && !validateEmail(email);
  const passwordValid = passwordTouched && !passwordError && !validatePassword(password);

  function handleCapsLock(event: KeyboardEvent<HTMLInputElement>) {
    setCapsLockOn(event.getModifierState("CapsLock"));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const emailMessage = validateEmail(email);
    const passwordMessage = validatePassword(password);
    setEmailTouched(true);
    setPasswordTouched(true);
    setEmailError(Boolean(emailMessage));
    setPasswordError(Boolean(passwordMessage));

    if (emailMessage || passwordMessage) {
      event.preventDefault();
      if (emailMessage) addToast(emailMessage);
      if (passwordMessage) addToast(passwordMessage);
      if (emailMessage) emailRef.current?.focus();
      else passwordRef.current?.focus();
    }
  }

  return (
    <div className="w-full max-w-[1040px]">
      <div className="mb-6 flex items-center gap-3 lg:hidden">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[8px] bg-[#4F46E5] text-white shadow-sm">
          <FlaskConical className="h-5 w-5" aria-hidden="true" />
        </span>
        <p className="text-lg font-bold tracking-tight text-[#0F172A]">TestHub</p>
      </div>

      <div className="grid overflow-hidden rounded-[8px] border border-[#E2E8F0] bg-white shadow-[0_16px_40px_-16px_rgba(15,23,42,0.12)] lg:grid-cols-2">
        <aside
          aria-label="TestHub"
          className="hidden flex-col justify-between border-r border-[#E2E8F0] bg-[#EEF2FF]/70 p-10 lg:flex"
        >
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[8px] bg-[#4F46E5] text-white shadow-sm">
              <FlaskConical className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="text-lg font-bold tracking-tight text-[#0F172A]">TestHub</p>
          </div>
          <div className="my-8 flex justify-center">
            <BrandIllustration />
          </div>
        </aside>

        <section className="p-6 sm:p-8 lg:p-10">
          <form action={formAction} onSubmit={handleSubmit} noValidate className="space-y-6">
            <div className="space-y-2">
              <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Welcome back</h1>
              <p className="text-sm text-[#475569]">Sign in to your TestHub account</p>
            </div>

            <fieldset disabled={pending} className="contents">
              <div className="space-y-4">
                <div className="space-y-2">
                  <label htmlFor="email" className="block text-sm font-semibold text-[#0F172A]">
                    Email
                  </label>
                  <div className="relative">
                    <Mail
                      className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${emailError ? "text-[#DC2626]" : emailValid ? "text-[#16A34A]" : "text-[#64748B]"}`}
                      aria-hidden="true"
                    />
                    <input
                      ref={emailRef}
                      id="email"
                      name="email"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(event) => {
                        const nextEmail = event.target.value;
                        setEmail(nextEmail);
                        if (emailError) setEmailError(Boolean(validateEmail(nextEmail)));
                      }}
                      onBlur={() => setEmailTouched(true)}
                      aria-invalid={emailError}
                      className={`min-h-12 w-full rounded-[8px] border bg-white pl-10 pr-10 text-sm text-[#0F172A] placeholder:text-[#64748B] transition focus:outline-none focus:ring-2 focus:ring-offset-0 disabled:cursor-not-allowed disabled:bg-[#F1F5F9] disabled:text-[#64748B] read-only:cursor-default read-only:bg-[#F8FAFC] [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#EEF2FF] ${emailError ? "border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/20" : emailValid ? "border-[#16A34A] focus:border-[#16A34A] focus:ring-[#16A34A]/20" : "border-[#CBD5E1] hover:border-[#94A3B8] focus:border-[#4F46E5] focus:ring-[#4F46E5]/20"}`}
                    />
                    {emailError ? (
                      <AlertCircle className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#DC2626]" aria-hidden="true" />
                    ) : emailValid ? (
                      <CheckCircle2 className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#16A34A]" aria-hidden="true" />
                    ) : null}
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="password" className="block text-sm font-semibold text-[#0F172A]">
                    Password
                  </label>
                  <div className="relative">
                    <Lock
                      className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${passwordError ? "text-[#DC2626]" : passwordValid ? "text-[#16A34A]" : "text-[#64748B]"}`}
                      aria-hidden="true"
                    />
                    <input
                      ref={passwordRef}
                      id="password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(event) => {
                        const nextPassword = event.target.value;
                        setPassword(nextPassword);
                        if (passwordError) setPasswordError(Boolean(validatePassword(nextPassword)));
                      }}
                      onBlur={() => setPasswordTouched(true)}
                      onKeyDown={handleCapsLock}
                      onKeyUp={handleCapsLock}
                      aria-invalid={passwordError}
                      aria-describedby={capsLockOn ? "capslock-warning" : undefined}
                      className={`min-h-12 w-full rounded-[8px] border bg-white pl-10 pr-12 text-sm text-[#0F172A] transition focus:outline-none focus:ring-2 focus:ring-offset-0 disabled:cursor-not-allowed disabled:bg-[#F1F5F9] disabled:text-[#64748B] read-only:cursor-default read-only:bg-[#F8FAFC] [&::-ms-clear]:hidden [&::-ms-reveal]:hidden [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#EEF2FF] ${passwordError ? "border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/20" : passwordValid ? "border-[#16A34A] focus:border-[#16A34A] focus:ring-[#16A34A]/20" : "border-[#CBD5E1] hover:border-[#94A3B8] focus:border-[#4F46E5] focus:ring-[#4F46E5]/20"}`}
                    />
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => setShowPassword((visible) => !visible)}
                      aria-controls="password"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                      className="absolute right-0 top-1/2 z-10 grid min-h-[44px] min-w-[44px] -translate-y-1/2 cursor-pointer place-items-center rounded-[8px] text-[#475569] transition hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#4F46E5] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                    </button>
                  </div>
                  {capsLockOn && (
                    <p id="capslock-warning" role="status" className="flex items-center gap-1.5 text-xs font-medium text-[#B45309]">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Caps Lock is on</span>
                    </p>
                  )}
                </div>

                <div className="flex justify-end">
                  <Link
                    href="/forgot-password"
                    aria-disabled={pending}
                    tabIndex={pending ? -1 : undefined}
                    className={`inline-flex min-h-[44px] items-center rounded-[8px] px-1 text-sm font-semibold text-[#4F46E5] no-underline transition hover:text-[#4338CA] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] ${pending ? "pointer-events-none opacity-60" : ""}`}
                  >
                    Forgot password?
                  </Link>
                </div>
              </div>
            </fieldset>

            <button
              type="submit"
              disabled={pending}
              className={`inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-[8px] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] disabled:cursor-not-allowed disabled:opacity-60 ${state.ok ? "bg-[#16A34A]" : "bg-[#4F46E5] hover:bg-[#4338CA] active:bg-[#3730A3]"}`}
            >
              {pending ? (
                <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /><span>Signing in…</span></>
              ) : state.ok ? (
                <><Check className="h-4 w-4" aria-hidden="true" /><span>Signed in</span></>
              ) : (
                <span>Sign In</span>
              )}
            </button>
          </form>
        </section>
      </div>

      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
