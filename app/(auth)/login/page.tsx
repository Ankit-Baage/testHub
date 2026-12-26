import { Suspense } from "react";
import { LoginForm } from "@/features/auth/LoginForm";

export const metadata = { title: "Sign In — TestHub" };

async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; reset?: string }>;
}) {
  const { error, reset } = await searchParams;
  return <LoginForm error={error} reset={reset} />;
}

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; reset?: string }>;
}) {
  return (
    <Suspense fallback={<div className="ui-card h-96 w-full max-w-md animate-pulse" />}>
      <Login searchParams={searchParams} />
    </Suspense>
  );
}
