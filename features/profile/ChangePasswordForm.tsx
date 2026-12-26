"use client";

import { useActionState } from "react";
import { CheckCircle2, Clock, KeyRound, Lock, XCircle } from "lucide-react";
import { idleActionState } from "../../lib/action-state";
import { changePasswordAction } from "./actions";

export function ChangePasswordForm({ hasPersonalPassword }: { hasPersonalPassword: boolean }) {
  const [state, formAction, pending] = useActionState(changePasswordAction, idleActionState);

  return (
    <form action={formAction} className="ui-card overflow-hidden">
      <div className="border-b border-line bg-surface-2 px-6 py-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-ink">
              <KeyRound className="h-4 w-4 text-brand" aria-hidden="true" />
              Security & password
            </h2>
            <p className="mt-0.5 text-sm text-muted">
              {hasPersonalPassword
                ? "You are signed in with your personal password."
                : "Set a personal password to replace the shared role credential."}
            </p>
          </div>
          <span
            className={`ui-badge ${hasPersonalPassword ? "ui-badge-success" : "ui-badge-warning"}`}
          >
            {hasPersonalPassword ? "Personal password" : "Shared credential"}
          </span>
        </div>
      </div>

      <div className="space-y-4 p-6">
        <fieldset disabled={pending} className="contents">
          <div className="space-y-1.5">
            <label htmlFor="current-password" className="ui-label">Current password</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                id="current-password"
                name="currentPassword"
                type="password"
                required
                autoComplete="current-password"
                placeholder="Enter current password"
                className="ui-input pl-10"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="new-password-profile" className="ui-label">New password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                <input
                  id="new-password-profile"
                  name="newPassword"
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
              <label htmlFor="confirm-password-profile" className="ui-label">Confirm new password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                <input
                  id="confirm-password-profile"
                  name="confirmPassword"
                  type="password"
                  required
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  placeholder="Repeat new password"
                  className="ui-input pl-10"
                />
              </div>
            </div>
          </div>
        </fieldset>

        {state.message && (
          <div
            role="status"
            className={
              state.ok
                ? "flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-success-soft px-4 py-3 text-sm font-medium text-success"
                : "flex items-center gap-2.5 rounded-xl border border-rose-200 bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
            }
          >
            {state.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{state.message}</span>
          </div>
        )}

        <div className="flex justify-end border-t border-line pt-4">
          <button type="submit" disabled={pending} className="ui-btn-secondary">
            {pending ? (
              <>
                <Clock className="h-4 w-4 animate-spin" aria-hidden="true" />
                Updating...
              </>
            ) : (
              <>
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                Update password
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
