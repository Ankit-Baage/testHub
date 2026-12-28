"use client";

import Link from "next/link";
import Image from "next/image";
import { useActionState, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import { DevCrewWordmark } from "../../components/brand/DevCrewWordmark";
import { loginWithStateAction, type LoginActionState } from "./actions";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const initial: LoginActionState = { ok: false, message: "", email: "" };
const field =
  "min-h-12 w-full rounded-lg border border-slate-500 bg-white pl-10 pr-12 text-base text-[#12354e] focus:border-[#006eb8] focus:outline-none focus:ring-2 focus:ring-[#006eb8]/30 aria-[invalid=true]:border-red-700 disabled:bg-slate-100";
const icon = "pointer-events-none absolute left-3 top-4 h-4 w-4 text-slate-500";

const LANES = [
  { name: "To do", cards: ["w-10/12", "w-7/12"] },
  { name: "In progress", cards: ["w-9/12"] },
  { name: "Done", cards: ["w-8/12", "w-11/12", "w-6/12"] },
];

function Board() {
  return (
    <div aria-hidden="true" className="mt-6 grid grid-cols-3 gap-2 lg:mt-10 lg:gap-3">
      {LANES.map((lane, i) => (
        <div key={lane.name} className="rounded-lg bg-white/10 p-2 lg:p-3">
          <p className="mb-2 text-xs font-semibold text-white">{lane.name}</p>
          {lane.cards.map((w, j) => (
            <div key={w} className={`mb-2 rounded-md bg-white p-2 ${j > 0 ? "hidden md:block" : ""}`}>
              <div className={`h-1.5 rounded ${w} ${i === 1 ? "bg-[#f99d1b]" : "bg-[#a5c8d1]"}`} />
            </div>
          ))}
        </div>
      ))}
    </div>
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
    <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-xl md:max-w-xl lg:grid lg:max-w-5xl lg:grid-cols-2">
      <header className="bg-[#12354e] p-6 md:p-8 lg:flex lg:flex-col lg:justify-center lg:p-12">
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
        <Board />
      </header>

      <form action={formAction} onSubmit={handleSubmit} noValidate className="space-y-5 p-6 text-[#12354e] md:p-10 lg:p-12">
        <div>
          <h1 className="text-2xl font-bold">Sign in</h1>
          <p className="mt-1 text-sm text-slate-600">Pick up your team’s work where you left it.</p>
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
              disabled={pending} className="absolute right-0 top-0 grid h-12 w-12 place-items-center disabled:cursor-not-allowed disabled:opacity-50">
              {show ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
          {caps && <p role="status" className="mt-1 text-sm text-amber-800">Caps Lock is on</p>}
          <p id="password-error" role="alert" className="mt-1 text-sm text-red-700">{errors.password}</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" name="remember" checked={remember} onChange={(e) => setRemember(e.target.checked)}
              disabled={pending} className="h-4 w-4 accent-[#006eb8] disabled:cursor-not-allowed" />
            Remember me
          </label>
          <Link href="/forgot-password" aria-disabled={pending} tabIndex={pending ? -1 : undefined}
            onClick={(event) => { if (pending) event.preventDefault(); }}
            className="flex min-h-11 items-center font-semibold text-[#006eb8] hover:underline aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:no-underline">
            Forgot password?
          </Link>
        </div>

        <button type="submit" disabled={pending}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#006eb8] font-semibold text-white hover:bg-[#005b99] disabled:opacity-60">
          {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {pending ? "Signing in…" : state.ok ? "Signed in" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
