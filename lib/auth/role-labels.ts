import { roles } from "../../config/auth";

export function roleLabel(role?: string | null): string {
  if (role === roles.admin) return "Admin";
  if (role === roles.techLead) return "Tech Lead";
  if (role === roles.frontendEngineer) return "Frontend Engineer";
  if (role === roles.backendEngineer) return "Backend Engineer";
  if (role === roles.tester) return "Tester";
  if (role === roles.designer) return "Designer";
  return role?.trim() || "Member";
}

export function roleBadgeLabel(role?: string | null): string {
  if (role === roles.admin) return "Admin";
  if (role === roles.techLead) return "Tech Lead";
  if (role === roles.frontendEngineer) return "Frontend Engineer";
  if (role === roles.backendEngineer) return "Backend Engineer";
  if (role === roles.tester) return "Tester";
  if (role === roles.designer) return "Designer";
  return role?.trim() || "Member";
}
