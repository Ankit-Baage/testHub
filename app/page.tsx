import { Suspense } from "react";
import { redirect } from "next/navigation";
import { io } from "next/cache";
import { auth } from "../auth";
import { authPaths, isAdmin, isTechLead } from "../config/auth";

async function HomeContent() {
  await io();
  const session = await auth();
  if (!session) {
    redirect(authPaths.login);
    return null;
  }
  redirect(isAdmin(session.user.role)
    ? authPaths.home
    : isTechLead(session.user.role)
      ? authPaths.leadHome
      : authPaths.testerHome);
  return null;
}

export default function Home() {
  return (
    <Suspense fallback={<p className="p-8">Loading...</p>}>
      <HomeContent />
    </Suspense>
  );
}
