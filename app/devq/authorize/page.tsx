import { Suspense } from "react";
import { DevqAuthorizeForm } from "../../../features/devq/DevqAuthorizeForm";

export const metadata = { title: "Authorize DevQ" };

type Props = { searchParams: Promise<{ code?: string }> };

export default async function DevqAuthorizePage({ searchParams }: Props) {
  const { code = "" } = await searchParams;
  return <main className="flex min-h-screen items-center justify-center bg-app px-4 py-10">
    <Suspense fallback={<div className="ui-card h-80 w-full max-w-lg animate-pulse" />}>
      <DevqAuthorizeForm initialCode={code} />
    </Suspense>
  </main>;
}
