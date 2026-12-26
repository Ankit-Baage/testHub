import { NextResponse } from "next/server";
import { requireApiUser } from "../../../lib/auth/api";
import { listReportsForUser } from "../../../lib/data/reports";

export async function GET(request: Request) {
  const result = await requireApiUser();
  if (result.error) return result.error;
  const url = new URL(request.url);
  const projectIdRaw = url.searchParams.get("projectId");
  const projectId = projectIdRaw && /^\d+$/.test(projectIdRaw) ? Number(projectIdRaw) : undefined;
  const status = url.searchParams.get("status")?.trim() || undefined;
  const authorId = url.searchParams.get("authorId")?.trim() || undefined;
  const reports = await listReportsForUser(result.user, { projectId, status, authorId });
  return NextResponse.json({ reports });
}
