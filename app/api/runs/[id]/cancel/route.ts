import { NextResponse } from "next/server";
import { requireApiAdmin } from "../../../../../lib/auth/api";
import { requestRunCancel, getRunByIdAdmin } from "../../../../../lib/data/runs";
import { recordActivity } from "../../../../../lib/data/activity";
import { pool } from "../../../../../lib/db";

type Ctx = { params: Promise<{ id: string }> };
function parseIdParam(id: string) { return /^\d+$/.test(id) && Number(id) > 0 ? Number(id) : null; }

export async function POST(_request: Request, ctx: Ctx) {
  const result = await requireApiAdmin();
  if (result.error) return result.error;
  const { id } = await ctx.params;
  const runId = parseIdParam(id);
  if (!runId) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const run = await getRunByIdAdmin(runId);
  if (!run) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const ok = await requestRunCancel(runId);
  if (!ok) return NextResponse.json({ error: "Run cannot be cancelled in its current state." }, { status: 409 });
  await recordActivity(pool, { actorId: result.user.id, entityType: "test_run", entityId: runId, action: "run.cancel_requested", details: { previousStatus: run.status, source: "api" } });
  return NextResponse.json({ ok: true });
}
