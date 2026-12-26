import { NextResponse } from "next/server";
import { requireApiUser } from "../../../../../lib/auth/api";
import { getManualExecutionById, getManualExecutionArtifacts } from "../../../../../lib/data/manual-executions";

type Ctx = { params: Promise<{ id: string }> };
function parseIdParam(id: string) { return /^\d+$/.test(id) && Number(id) > 0 ? Number(id) : null; }

export async function GET(_request: Request, ctx: Ctx) {
  const result = await requireApiUser();
  if (result.error) return result.error;
  const { id } = await ctx.params;
  const executionId = parseIdParam(id);
  if (!executionId) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const execution = await getManualExecutionById(result.user, executionId);
  if (!execution) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const artifacts = await getManualExecutionArtifacts(executionId);
  return NextResponse.json({ execution, artifacts });
}
