import { NextResponse } from "next/server";
import { requireApiAdmin } from "../../../lib/auth/api";
import { listTesters, createTester } from "../../../lib/data/team";
import { recordActivity } from "../../../lib/data/activity";
import { pool } from "../../../lib/db";
import { parseText } from "../projects/_validation";

export async function GET() {
  const result = await requireApiAdmin();
  if (result.error) return result.error;
  const testers = await listTesters();
  return NextResponse.json({ testers });
}

export async function POST(request: Request) {
  const result = await requireApiAdmin();
  if (result.error) return result.error;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const input = (body ?? {}) as Record<string, unknown>;
  try {
    const name = parseText(input.name, "name", 120);
    const email = parseText(input.email, "email", 254).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Email is invalid." }, { status: 400 });
    }
    const user = await createTester({ email, name });
    await recordActivity(pool, { actorId: result.user.id, entityType: "user", entityId: Number(user.id), action: "user.created", details: { email: user.email, role: user.role, source: "api" } });
    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    const pg = error as { code?: string };
    if (pg.code === "23505") return NextResponse.json({ error: "A user with that email already exists." }, { status: 409 });
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid request." }, { status: 400 });
  }
}
