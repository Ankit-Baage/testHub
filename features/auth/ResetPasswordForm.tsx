"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowLeft, Check, Clock, Lock, XCircle } from "lucide-react";
import { DevCrewMark } from "../../components/brand/DevCrewMark";
import { DevCrewWordmark } from "../../components/brand/DevCrewWordmark";
import { idleActionState } from "../../lib/action-state";
import { resetPasswordAction } from "./actions";

export function ResetPasswordForm({
  token,
  emailHint,
}: {
  token: string;
  emailHint?: string;
}) {
  const [state, formAction, pending] = useActionState(
    resetPasswordAction,
    idleActionState,
  );

  return (
    <div className="w-full max-w-md">
      <div className="mb-7 flex items-center gap-3.5">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand to-accent text-white shadow-lg shadow-brand/25">
          <DevCrewMark className="h-7 w-7 text-white" />
        </span>
        <div>
          <DevCrewWordmark className="text-xl tracking-tight text-ink" />
          <p className="text-xs font-medium text-muted">Set a new password</p>
        </div>
      </div>

      <form action={formAction} className="ui-card space-y-5 p-7 sm:p-8">
        <fieldset disabled={pending} className="contents">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-ink">Choose a new password</h2>
            <p className="mt-1 text-sm text-muted">
              {emailHint
                ? `Updating credentials for ${emailHint}.`
                : "Create a strong password with at least 8 characters."}
            </p>
          </div>

          <input type="hidden" name="token" value={token} />

          <div className="space-y-1.5">
            <label htmlFor="new-password" className="ui-label">New password</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                id="new-password"
                name="password"
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                className="ui-input pl-10"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="confirm-password" className="ui-label">Confirm new password</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                id="confirm-password"
                name="confirmPassword"
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                placeholder="Repeat your new password"
                className="ui-input pl-10"
              />
            </div>
          </div>
        </fieldset>

        {state.message && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-danger-soft p-3.5 text-xs font-medium leading-relaxed text-danger"
          >
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{state.message}</span>
          </div>
        )}

        <button type="submit" disabled={pending} className="ui-btn w-full py-2.5">
          {pending ? (
            <>
              <Clock className="h-4 w-4 animate-spin" aria-hidden="true" />
              Updating password...
            </>
          ) : (
            <>
              Update password
              <Check className="h-4 w-4" aria-hidden="true" />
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
