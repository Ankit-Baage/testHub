import { isAdmin } from "../../config/auth";

export function roleLabel(role?: string | null): string {
  if (isAdmin(role ?? undefined)) return "Tech Lead";
  if (role === "tester") return "Tester";
  return role?.trim() || "Member";
}

export function roleBadgeLabel(role?: string | null): string {
  if (isAdmin(role ?? undefined)) return "Tech Lead";
  if (role === "tester") return "Team Member";
  return role?.trim() || "Member";
}
