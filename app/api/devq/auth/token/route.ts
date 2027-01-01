import { NextResponse } from "next/server";
import { DevqError, issueApprovedDevqToken } from "../../../../../lib/data/devq";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null) as { deviceCode?: unknown } | null;
    const result = await issueApprovedDevqToken(String(body?.deviceCode ?? ""));
    return NextResponse.json(result, { status: result.status === "PENDING" ? 202 : 200 });
  } catch (error) {
    if (error instanceof DevqError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[devq] token polling failed", error);
    return NextResponse.json({ error: "Could not finish DevQ sign-in." }, { status: 500 });
  }
}
