import { NextResponse } from "next/server";
import { requireApiUser } from "../../../lib/auth/api";
import { getAnalyticsOverview } from "../../../lib/data/analytics";

export async function GET() {
  const result = await requireApiUser();
  if (result.error) return result.error;
  const overview = await getAnalyticsOverview(result.user);
  return NextResponse.json({ analytics: overview });
}
