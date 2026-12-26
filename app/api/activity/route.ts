import { NextResponse } from "next/server";
import { requireApiAdmin } from "../../../lib/auth/api";
import { listRecentActivity } from "../../../lib/data/activity";

export async function GET(request: Request) {
  const result = await requireApiAdmin();
  if (result.error) return result.error;
  const url = new URL(request.url);
  const limitParam = url.searchParams.get("limit");
  const limit = limitParam && /^\d+$/.test(limitParam) ? Number(limitParam) : 20;
  const activity = await listRecentActivity(limit);
  return NextResponse.json({ activity });
}
