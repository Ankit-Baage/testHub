import { NextResponse } from "next/server";
import { requireApiUser } from "../../../../../lib/auth/api";
import { isAdmin, isTechLead } from "../../../../../config/auth";
import { canAccessProject } from "../../../../../lib/data/access";
import { requestRunCancel, getRunByIdAdmin } from "../../../../../lib/data/runs";
import { recordActivity } from "../../../../../lib/data/activity";
import { pool } from "../../../../../lib/db";

type Ctx = { params: Promise<{ id: string }> };
function parseIdParam(id: string) { return /^\d+$/.test(id) && Number(id) > 0 ? Number(id) : null; }

export async function POST(_request: Request, ctx: Ctx) {
  const result = await requireApiUser();
  if (result.error) return result.error;
  const { id } = await ctx.params;
  const runId = parseIdParam(id);
  if (!runId) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const run = await getRunByIdAdmin(runId);
  if (!run) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (isAdmin(result.user.role)) return NextResponse.json({ error: "Admin access is read-only for run operations." }, { status: 403 });
  if (isTechLead(result.user.role)) {
    if (!(await canAccessProject(result.user, run.projectId))) return NextResponse.json({ error: "Not found." }, { status: 404 });
  } else if (run.triggeredBy !== result.user.id) {
    return NextResponse.json({ error: "You can only cancel your own run." }, { status: 403 });
  }
  const ok = await requestRunCancel(runId);
  if (!ok) return NextResponse.json({ error: "Run cannot be cancelled in its current state." }, { status: 409 });
  await recordActivity(pool, { actorId: result.user.id, entityType: "test_run", entityId: runId, action: "run.cancel_requested", details: { previousStatus: run.status, source: "api" } });
  return NextResponse.json({ ok: true });
}
