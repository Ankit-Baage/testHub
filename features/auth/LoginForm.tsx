"use client";

import Link from "next/link";
import Image from "next/image";
import { useActionState, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Code2, Database, Eye, EyeOff, Loader2, Lock, Mail, Palette, ShieldCheck } from "lucide-react";
import { DevCrewWordmark } from "../../components/brand/DevCrewWordmark";
import { loginWithStateAction, type LoginActionState } from "./actions";
import { TeamIllustration } from "./TeamIllustration";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const initial: LoginActionState = { ok: false, message: "", email: "" };
const field =
  "min-h-12 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-12 text-base text-[#12354e] shadow-sm transition placeholder:text-slate-400 hover:border-slate-400 focus:border-[#4F46E5] focus:outline-none focus:ring-4 focus:ring-[#4F46E5]/15 aria-[invalid=true]:border-red-700 disabled:bg-slate-100";
const icon = "pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500";

const WORKSTREAMS = [
  { label: "Frontend", Icon: Code2 },
  { label: "Backend", Icon: Database },
  { label: "Design", Icon: Palette },
  { label: "QA", Icon: ShieldCheck },
];

function Workstreams() {
  return (
    <ul aria-label="Teams supported" className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:mt-6 lg:max-w-sm lg:grid-cols-2">
      {WORKSTREAMS.map(({ label, Icon }) => (
        <li key={label} className="flex min-h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-3 text-xs font-semibold text-white/90 shadow-sm backdrop-blur-sm">
          <Icon className="h-4 w-4 shrink-0 text-[#a5c8d1]" aria-hidden="true" />
          {label}
        </li>
      ))}
    </ul>
  );
}

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginWithStateAction, initial);
  const [email, setEmail] = useState(state.email);
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const [errors, setErrors] = useState({ email: "", password: "" });
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const checkCaps = (e: KeyboardEvent<HTMLInputElement>) => setCaps(e.getModifierState("CapsLock"));

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    const next = {
      email: EMAIL.test(email.trim()) ? "" : "Enter a valid email, like name@company.com",
      password: password ? "" : "Enter your password",
    };
    setErrors(next);
    if (next.email || next.password) {
      e.preventDefault();
      (next.email ? emailRef : passwordRef).current?.focus();
    }
  }

  return (
    <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-xl ring-1 ring-slate-900/5 md:max-w-xl lg:grid lg:max-w-5xl lg:grid-cols-2">
      <header className="relative isolate overflow-hidden bg-gradient-to-br from-[#102d43] via-[#12354e] to-[#25245f] p-6 md:p-8 lg:flex lg:min-h-[640px] lg:flex-col lg:justify-between lg:p-12">
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full border border-white/10" />
        <div aria-hidden="true" className="pointer-events-none absolute right-5 top-8 h-28 w-28 rounded-full bg-[#4F46E5]/20 blur-3xl" />
        <div className="relative z-10 flex flex-col lg:min-h-[544px] lg:justify-between">
        <div className="flex items-center gap-3">
          <Image
            src="/logo__login.png"
            alt=""
            width={44}
            height={44}
            priority
            className="h-11 w-11 shrink-0 rounded-lg"
          />
          <DevCrewWordmark className="text-xl text-white lg:text-2xl" />
        </div>
        <div className="mt-7 lg:mt-0">
          <div className="lg:hidden">
            <h1 className="text-2xl font-bold tracking-tight text-white">Welcome back</h1>
            <p className="mt-1 text-sm text-white/75">Sign in to your DevCrew workspace.</p>
            <Workstreams />
          </div>
          <div className="hidden lg:block">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#a5c8d1]">
              One team. Every role.
            </p>
            <h2 className="mt-4 max-w-md text-4xl font-bold leading-tight tracking-tight text-white">
              Make great work happen, together.
            </h2>
            <p className="mt-4 max-w-md text-base leading-7 text-white/75">
              Keep every handoff visible, from the first design to the final release.
            </p>
            <blockquote className="mt-6 border-l-2 border-[#f99d1b] pl-4 text-sm font-medium leading-6 text-white/90">
              "Great teams make the next step clear and move forward together."
            </blockquote>
            <Workstreams />
          </div>
          <TeamIllustration className="mt-5 h-[112px] w-full sm:h-[132px] lg:mt-6 lg:h-[178px]" />
        </div>
        </div>
      </header>

      <form action={formAction} onSubmit={handleSubmit} noValidate aria-busy={pending}
        className="space-y-5 p-6 text-[#12354e] md:p-10 lg:flex lg:flex-col lg:justify-center lg:p-12">
        <div className="hidden lg:block">
          <h1 className="text-3xl font-bold tracking-tight">Welcome back</h1>
          <p className="mt-1 text-sm text-slate-600">Your team and your work are right where you left them.</p>
        </div>

        {state.errorCode && state.message && !pending && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{state.message}</p>
        )}

        <div>
          <label htmlFor="email" className="mb-2 block text-sm font-semibold">Email address</label>
          <div className="relative">
            <Mail className={icon} aria-hidden="true" />
            <input ref={emailRef} id="email" name="email" type="email" autoComplete="email" placeholder="name@company.com"
              value={email} onChange={(e) => setEmail(e.target.value)} readOnly={pending}
              aria-invalid={!!errors.email} aria-describedby="email-error" className={field} />
          </div>
          <p id="email-error" role="alert" className="mt-1 text-sm text-red-700">{errors.email}</p>
        </div>

        <div>
          <label htmlFor="password" className="mb-2 block text-sm font-semibold">Password</label>
          <div className="relative">
            <Lock className={icon} aria-hidden="true" />
            <input ref={passwordRef} id="password" name="password" type={show ? "text" : "password"} autoComplete="current-password"
              value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={checkCaps} onKeyUp={checkCaps}
              readOnly={pending} aria-invalid={!!errors.password} aria-describedby="password-error" className={field} />
            <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}
              disabled={pending} className="absolute right-0 top-0 grid h-12 w-12 place-items-center rounded-xl text-slate-600 transition hover:text-[#4F46E5] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#4F46E5]/20 disabled:cursor-not-allowed disabled:opacity-50">
              {show ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
          {caps && <p role="status" className="mt-1 text-sm text-amber-800">Caps Lock is on</p>}
          <p id="password-error" role="alert" className="mt-1 text-sm text-red-700">{errors.password}</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" name="remember" checked={remember} onChange={(e) => setRemember(e.target.checked)}
              disabled={pending} className="h-4 w-4 accent-[#4F46E5] disabled:cursor-not-allowed" />
            Remember me
          </label>
          <Link href="/forgot-password" aria-disabled={pending} tabIndex={pending ? -1 : undefined}
            onClick={(event) => { if (pending) event.preventDefault(); }}
            className="flex min-h-11 items-center font-semibold text-[#4F46E5] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] focus-visible:ring-offset-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:no-underline">
            Forgot password?
          </Link>
        </div>

        <button type="submit" disabled={pending}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#4338CA] font-semibold text-white shadow-md shadow-[#4F46E5]/20 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-[#4F46E5]/25 active:translate-y-0 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#4F46E5]/25 focus-visible:ring-offset-2 disabled:translate-y-0 disabled:cursor-wait disabled:opacity-65">
          {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {pending ? "Signing in..." : state.ok ? "Signed in" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
