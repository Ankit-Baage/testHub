"use client";

import { useActionState } from "react";
import { Check, Clock, LockKeyhole, ShieldCheck } from "lucide-react";
import { DevCrewMark } from "../../components/brand/DevCrewMark";
import { DevCrewWordmark } from "../../components/brand/DevCrewWordmark";
import { idleActionState } from "../../lib/action-state";
import { changeTemporaryPasswordAction } from "./actions";

export function ChangeTemporaryPasswordForm({ name }: { name: string }) {
  const [state, formAction, pending] = useActionState(changeTemporaryPasswordAction, idleActionState);

  return (
    <div className="w-full max-w-lg">
      <div className="mb-6 flex items-center gap-3.5 px-1 sm:mb-7">
        <DevCrewMark className="h-12 w-12 shadow-md shadow-brand/20 sm:h-14 sm:w-14" alt="" priority />
        <div>
          <DevCrewWordmark className="text-xl tracking-tight text-ink sm:text-2xl" />
          <p className="mt-0.5 text-xs font-medium text-muted sm:text-sm">Secure your new account</p>
        </div>
      </div>

      <form action={formAction} aria-busy={pending} className="ui-card overflow-hidden rounded-3xl">
        <div className="border-b border-line bg-gradient-to-br from-brand/10 via-white to-[#f99d1b]/10 px-6 py-7 sm:px-9 sm:py-9">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/10 text-brand ring-1 ring-brand/10">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.16em] text-brand">Account security</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">Set your new password</h1>
          <p className="mt-2 max-w-md text-sm leading-6 text-muted">
            Welcome, <span className="font-semibold text-ink">{name}</span>. Create a personal password to finish setting up your DevCrew account.
          </p>
        </div>

        <fieldset disabled={pending} className="space-y-6 px-6 py-7 sm:px-9 sm:py-8">
          <div className="space-y-2">
            <label htmlFor="temporary-new-password" className="ui-label">New password</label>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                id="temporary-new-password"
                name="newPassword"
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                aria-describedby="temporary-password-hint"
                className="ui-input min-h-12 pl-10"
              />
            </div>
            <p id="temporary-password-hint" className="text-xs leading-5 text-muted">Use 8 to 128 characters. You can change it again from your profile.</p>
          </div>

          <div className="space-y-2">
            <label htmlFor="temporary-confirm-password" className="ui-label">Confirm new password</label>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                id="temporary-confirm-password"
                name="confirmPassword"
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                placeholder="Enter it again"
                className="ui-input min-h-12 pl-10"
              />
            </div>
          </div>
        </fieldset>

        <div className="space-y-4 border-t border-line bg-surface-2/40 px-6 py-5 sm:px-9 sm:py-6">
          {state.message && <p role="alert" className="rounded-xl border border-rose-200 bg-danger-soft p-3.5 text-sm font-medium text-danger">{state.message}</p>}
          <button type="submit" disabled={pending} className="ui-btn flex min-h-12 w-full items-center justify-center gap-2 rounded-xl text-sm">
            {pending ? <><Clock className="h-4 w-4 animate-spin" aria-hidden="true" /> Saving password…</> : <>Save password <Check className="h-4 w-4" aria-hidden="true" /></>}
          </button>
          <p className="text-center text-xs leading-5 text-muted">Your password is stored securely and is never shown to other team members.</p>
        </div>
      </form>
    </div>
  );
}
