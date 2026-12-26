import { NextResponse } from "next/server";
import { requireApiUser } from "../../../../../lib/auth/api";
import { canAccessProject } from "../../../../../lib/data/access";
import { listQualityGatePolicies, evaluateProjectQualityGates } from "../../../../../lib/data/quality-gates";

type Ctx = { params: Promise<{ id: string }> };
function parseIdParam(id: string) {
  return /^\d+$/.test(id) && Number(id) > 0 ? Number(id) : null;
}

export async function GET(_request: Request, ctx: Ctx) {
  const result = await requireApiUser();
  if (result.error) return result.error;
  const { id } = await ctx.params;
  const projectId = parseIdParam(id);
  if (!projectId) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const allowed = await canAccessProject(result.user, projectId);
  if (!allowed) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const [policies, evaluations] = await Promise.all([
    listQualityGatePolicies(projectId),
    evaluateProjectQualityGates(projectId),
  ]);
  return NextResponse.json({ policies, evaluations });
}
