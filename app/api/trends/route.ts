import { NextResponse } from "next/server";
import { requireApiUser } from "../../../lib/auth/api";
import { canAccessProject } from "../../../lib/data/access";
import { getTrendsOverview, parseTrendRange } from "../../../lib/data/trends";

export async function GET(request: Request) {
  const result = await requireApiUser();
  if (result.error) return result.error;

  const url = new URL(request.url);
  const days = parseTrendRange(url.searchParams.get("days") ?? undefined);
  const projectIdRaw = url.searchParams.get("projectId");
  const requestedProjectId = projectIdRaw && /^\d+$/.test(projectIdRaw) ? Number(projectIdRaw) : null;
  const projectId = requestedProjectId && (await canAccessProject(result.user, requestedProjectId))
    ? requestedProjectId
    : null;

  const overview = await getTrendsOverview(result.user, { days, projectId });
  return NextResponse.json({ trends: overview });
}
