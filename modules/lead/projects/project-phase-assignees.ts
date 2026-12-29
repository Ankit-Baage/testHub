export type ProjectAssigneeOption = {
  id: string;
  name: string;
  designation: string;
  role: string;
};

const rolesByProjectPhase: Record<string, string[]> = {
  PLANNING: ["frontend_engineer", "backend_engineer", "tester", "designer"],
  DESIGN: ["designer"],
  PROGRAMMING: ["frontend_engineer", "backend_engineer"],
  TESTING: [],
  COMPLETE: [],
};

export function projectAssigneesForPhase(phase: string, members: ProjectAssigneeOption[]) {
  const allowedRoles = rolesByProjectPhase[phase] ?? [];
  return members.filter((member) => allowedRoles.includes(member.role) || (member.role === "tech_lead" && phase !== "TESTING" && phase !== "COMPLETE"));
}
