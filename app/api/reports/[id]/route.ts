import { NextResponse } from "next/server";
import { requireApiUser } from "../../../../lib/auth/api";
import { getReportById, listReportVersions, listReportReviews } from "../../../../lib/data/reports";

type Ctx = { params: Promise<{ id: string }> };
function parseIdParam(id: string) { return /^\d+$/.test(id) && Number(id) > 0 ? Number(id) : null; }

export async function GET(_request: Request, ctx: Ctx) {
  const result = await requireApiUser();
  if (result.error) return result.error;
  const { id } = await ctx.params;
  const reportId = parseIdParam(id);
  if (!reportId) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const report = await getReportById(result.user, reportId);
  if (!report) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const [versions, reviews] = await Promise.all([listReportVersions(reportId), listReportReviews(reportId)]);
  return NextResponse.json({ report, versions, reviews });
}
