"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowLeft, Clock, Mail, Send } from "lucide-react";
import { DevCrewMark } from "../../components/brand/DevCrewMark";
import { ActionStateToast } from "../../components/ui/ToastProvider";
import { DevCrewWordmark } from "../../components/brand/DevCrewWordmark";
import { idleActionState } from "../../lib/action-state";
import { requestPasswordResetAction } from "./actions";

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(
    requestPasswordResetAction,
    idleActionState,
  );

  return (
    <div className="w-full max-w-md">
      <div className="mb-7 flex items-center gap-3.5">
        <DevCrewMark className="h-12 w-12 shadow-md shadow-brand/20" alt="" />
        <div>
          <DevCrewWordmark className="text-xl tracking-tight text-ink" />
          <p className="text-xs font-medium text-muted">Password recovery</p>
        </div>
      </div>

      <form action={formAction} className="ui-card space-y-5 p-7 sm:p-8">
        <ActionStateToast state={state} />
        <fieldset disabled={pending} className="contents">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-ink">Forgot your password?</h2>
            <p className="mt-1 text-sm text-muted">
              Enter your account email and we&apos;ll generate a single-use reset link valid for 1 hour.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reset-email" className="ui-label">Email address</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                id="reset-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@company.com"
                className="ui-input pl-10"
              />
            </div>
          </div>
        </fieldset>

        <button type="submit" disabled={pending} className="ui-btn w-full py-2.5">
          {pending ? (
            <>
              <Clock className="h-4 w-4 animate-spin" aria-hidden="true" />
              Sending link...
            </>
          ) : (
            <>
              Send reset link
              <Send className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>

        <div className="text-center">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted no-underline transition hover:text-brand"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to sign in
          </Link>
        </div>
      </form>
    </div>
  );
}
