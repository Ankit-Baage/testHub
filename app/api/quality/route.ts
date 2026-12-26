import { NextResponse } from "next/server";
import { requireApiUser } from "../../../lib/auth/api";
import { getQualityOverview } from "../../../lib/data/quality";

export async function GET() {
  const result = await requireApiUser();
  if (result.error) return result.error;
  const overview = await getQualityOverview(result.user);
  return NextResponse.json({ quality: overview });
}
