import { NextResponse } from "next/server";
import { requireApiUser } from "../../../../../lib/auth/api";
import { getReportById, addReportComment } from "../../../../../lib/data/reports";
import { recordActivity } from "../../../../../lib/data/activity";
import { pool } from "../../../../../lib/db";

type Ctx = { params: Promise<{ id: string }> };
function parseIdParam(id: string) { return /^\d+$/.test(id) && Number(id) > 0 ? Number(id) : null; }

export async function POST(request: Request, ctx: Ctx) {
  const result = await requireApiUser();
  if (result.error) return result.error;
  const { id } = await ctx.params;
  const reportId = parseIdParam(id);
  if (!reportId) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const report = await getReportById(result.user, reportId);
  if (!report) return NextResponse.json({ error: "Not found." }, { status: 404 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const input = (body ?? {}) as Record<string, unknown>;
  const commentBody = String(input.body ?? "").trim();
  const versionIdRaw = input.versionId;
  const versionId = versionIdRaw === undefined || versionIdRaw === null || versionIdRaw === "" ? null : Number(versionIdRaw);
  if (!commentBody) return NextResponse.json({ error: "body is required." }, { status: 400 });
  if (commentBody.length > 10000) return NextResponse.json({ error: "body is too long." }, { status: 400 });
  if (versionId !== null && (!Number.isInteger(versionId) || versionId <= 0)) return NextResponse.json({ error: "versionId is invalid." }, { status: 400 });

  await addReportComment({ reportId, versionId, authorId: result.user.id, body: commentBody });
  await recordActivity(pool, { actorId: result.user.id, entityType: "test_report", entityId: reportId, action: "report.comment_added", details: { versionId, source: "api" } });
  return NextResponse.json({ ok: true }, { status: 201 });
}
