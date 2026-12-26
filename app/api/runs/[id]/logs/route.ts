import { NextResponse } from "next/server";
import { requireApiUser } from "../../../../../lib/auth/api";
import { getRunById, listRunLogs } from "../../../../../lib/data/runs";

type Ctx = { params: Promise<{ id: string }> };
function parseIdParam(id: string) { return /^\d+$/.test(id) && Number(id) > 0 ? Number(id) : null; }

export async function GET(_request: Request, ctx: Ctx) {
  const result = await requireApiUser();
  if (result.error) return result.error;
  const { id } = await ctx.params;
  const runId = parseIdParam(id);
  if (!runId) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const run = await getRunById(result.user, runId);
  if (!run) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const logs = await listRunLogs(runId);
  return NextResponse.json({ logs });
}
