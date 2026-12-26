import Link from "next/link";
import { ArrowRight, CheckCircle2, FlaskConical, Lock, Mail, ShieldCheck } from "lucide-react";
import { login } from "./actions";

export function LoginForm({ error, reset }: { error?: string; reset?: string }) {
  return (
    <div className="w-full max-w-md">
      <div className="mb-7 flex items-center gap-3.5">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand to-accent text-white shadow-lg shadow-brand/25">
          <FlaskConical className="h-6 w-6" aria-hidden="true" />
        </span>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink">TestHub</h1>
          <p className="text-xs font-medium text-muted">Internal QA Workspace</p>
        </div>
      </div>

      <form action={login} className="ui-card space-y-5 p-7 sm:p-8">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-ink">Welcome back</h2>
          <p className="mt-1 text-sm text-muted">Sign in with your workspace email and password.</p>
        </div>

        {reset === "1" && (
          <p role="status" className="ui-badge ui-badge-success w-full justify-center py-2.5 text-center">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Password updated. You can sign in now.
          </p>
        )}

        <div className="space-y-1.5">
          <label htmlFor="email" className="ui-label">Email address</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="username"
              placeholder="you@company.com"
              className="ui-input pl-10"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="password" className="ui-label mb-0">Password</label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-brand no-underline transition hover:text-brand-strong hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="Enter your password"
              className="ui-input pl-10"
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="ui-badge ui-badge-danger w-full justify-center py-2.5">
            Invalid email or password.
          </p>
        )}

        <button type="submit" className="ui-btn w-full py-2.5">
          Sign in
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>

        <p className="flex items-center justify-center gap-1.5 text-xs text-muted">
          <ShieldCheck className="h-3.5 w-3.5 text-success" aria-hidden="true" />
          Protected team access · no self-registration
        </p>
      </form>
    </div>
  );
}
