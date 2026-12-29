import { redirect } from "next/navigation";
import { authPaths, isAdmin, isTechLead } from "@/config/auth";
import { requireUser } from "@/lib/auth/session";
import { userMustChangePassword } from "@/lib/auth/users";
import { ChangeTemporaryPasswordForm } from "@/features/auth/ChangeTemporaryPasswordForm";

export const metadata = { title: "Change temporary password — DevCrew" };

export default async function ChangePasswordPage() {
  const user = await requireUser({ allowPasswordChange: true });
  if (!(await userMustChangePassword(user.id))) {
    redirect(isAdmin(user.role) ? authPaths.home : isTechLead(user.role) ? authPaths.leadHome : authPaths.testerHome);
  }

  return <ChangeTemporaryPasswordForm name={user.name ?? user.email} />;
}
