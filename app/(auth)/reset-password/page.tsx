import Link from "next/link";
import { Suspense } from "react";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { DevCrewMark } from "@/components/brand/DevCrewMark";
import { DevCrewWordmark } from "@/components/brand/DevCrewWordmark";
import { ResetPasswordForm } from "@/features/auth/ResetPasswordForm";
import { findPasswordResetToken } from "@/lib/auth/password-reset";

export const metadata = { title: "Reset Password — DevCrew" };

function InvalidTokenCard() {
  return (
    <div className="w-full max-w-md">
      <div className="mb-7 flex items-center gap-3.5">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand to-accent text-white shadow-lg shadow-brand/25">
          <DevCrewMark className="h-7 w-7 text-white" />
        </span>
        <div>
          <DevCrewWordmark className="text-xl tracking-tight text-ink" />
          <p className="text-xs font-medium text-muted">Password recovery</p>
        </div>
      </div>

      <div className="ui-card space-y-5 p-7 text-center sm:p-8">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-warning-soft text-warning">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-ink">Link invalid or expired</h2>
          <p className="mt-1.5 text-sm text-muted">
            This password reset link can no longer be used. Please request a fresh link to continue.
          </p>
        </div>
        <div className="flex flex-col gap-2.5">
          <Link href="/forgot-password" className="ui-btn w-full py-2.5">
            Request a new link
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium text-muted no-underline transition hover:text-brand"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}

async function ResetPasswordContent({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  if (!token) return <InvalidTokenCard />;

  const record = await findPasswordResetToken(token);
  if (!record) return <InvalidTokenCard />;

  return <ResetPasswordForm token={token} emailHint={record.email} />;
}

export default function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  return (
    <Suspense fallback={<div className="ui-card h-96 w-full max-w-md animate-pulse" />}>
      <ResetPasswordContent searchParams={searchParams} />
    </Suspense>
  );
}
