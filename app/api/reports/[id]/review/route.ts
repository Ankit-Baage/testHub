import { NextResponse } from "next/server";
import { requireApiAdmin } from "../../../../../lib/auth/api";
import { reviewReport, getReportById } from "../../../../../lib/data/reports";
import { recordActivity } from "../../../../../lib/data/activity";
import { pool } from "../../../../../lib/db";

type Ctx = { params: Promise<{ id: string }> };
function parseIdParam(id: string) { return /^\d+$/.test(id) && Number(id) > 0 ? Number(id) : null; }

export async function POST(request: Request, ctx: Ctx) {
  const result = await requireApiAdmin();
  if (result.error) return result.error;
  const { id } = await ctx.params;
  const reportId = parseIdParam(id);
  if (!reportId) return NextResponse.json({ error: "Not found." }, { status: 404 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const input = (body ?? {}) as Record<string, unknown>;
  const versionId = Number(input.versionId);
  const decision = String(input.decision ?? "").trim().toUpperCase();
  const comment = String(input.comment ?? "").trim();

  if (!Number.isInteger(versionId) || versionId <= 0) return NextResponse.json({ error: "versionId is invalid." }, { status: 400 });
  if (decision !== "APPROVED" && decision !== "CHANGES_REQUESTED") return NextResponse.json({ error: "decision is invalid." }, { status: 400 });
  if (decision === "CHANGES_REQUESTED" && !comment) return NextResponse.json({ error: "Comment is required when requesting changes." }, { status: 400 });

  const existing = await getReportById(result.user, reportId);
  if (!existing) return NextResponse.json({ error: "Not found." }, { status: 404 });

  try {
    await reviewReport({ reportId, versionId, reviewerId: result.user.id, decision: decision as "APPROVED" | "CHANGES_REQUESTED", comment });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not review report." }, { status: 409 });
  }

  await recordActivity(pool, { actorId: result.user.id, entityType: "test_report", entityId: reportId, action: decision === "APPROVED" ? "report.approved" : "report.changes_requested", details: { versionId, source: "api" } });
  return NextResponse.json({ ok: true });
}
