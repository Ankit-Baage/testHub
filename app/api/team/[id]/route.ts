import { NextResponse } from "next/server";
import { requireApiUser } from "../../../../lib/auth/api";
import { isAdmin, isTechLead } from "../../../../config/auth";
import { getUserById } from "../../../../lib/data/team";
import { listProjectAssignmentsForUser, listModuleAssignmentsForUser } from "../../../../lib/data/assignments";

type Ctx = { params: Promise<{ id: string }> };
function parseIdParam(id: string) { return /^\d+$/.test(id) && Number(id) > 0 ? Number(id) : null; }

export async function GET(_request: Request, ctx: Ctx) {
  const result = await requireApiUser();
  if (result.error) return result.error;
  const { id } = await ctx.params;
  const userId = parseIdParam(id);
  if (!userId) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const member = await getUserById(userId);
  if (!member) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const isOwnTeamMember = isTechLead(result.user.role) && member.teamLeadId === result.user.id;
  if (!isAdmin(result.user.role) && result.user.id !== String(userId) && !isOwnTeamMember) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const [projectAssignments, moduleAssignments] = await Promise.all([
    listProjectAssignmentsForUser(userId),
    listModuleAssignmentsForUser(userId),
  ]);

  return NextResponse.json({ member, projectAssignments, moduleAssignments });
}
