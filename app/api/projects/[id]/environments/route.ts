import { NextResponse } from "next/server";
import { requireApiTechLead, requireApiUser } from "../../../../../lib/auth/api";
import { getProjectById, listEnvironments, createEnvironment } from "../../../../../lib/data/projects";
import { recordActivity } from "../../../../../lib/data/activity";
import { pool } from "../../../../../lib/db";
import { parseCode, parseText } from "../../_validation";

type Ctx = { params: Promise<{ id: string }> };
function parseIdParam(id: string) {
  return /^\d+$/.test(id) && Number(id) > 0 ? Number(id) : null;
}

export async function GET(_request: Request, ctx: Ctx) {
  const result = await requireApiUser();
  if (result.error) return result.error;
  const { id } = await ctx.params;
  const projectId = parseIdParam(id);
  if (!projectId) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const project = await getProjectById(result.user, projectId);
  if (!project) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const environments = await listEnvironments(projectId);
  return NextResponse.json({ environments });
}

export async function POST(request: Request, ctx: Ctx) {
  const result = await requireApiTechLead();
  if (result.error) return result.error;
  const { id } = await ctx.params;
  const projectId = parseIdParam(id);
  if (!projectId) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const project = await getProjectById(result.user, projectId);
  if (!project) return NextResponse.json({ error: "Not found." }, { status: 404 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const input = (body ?? {}) as Record<string, unknown>;
  try {
    const environment = await createEnvironment({
      projectId,
      name: parseText(input.name, "name", 120),
      code: parseCode(input.code, "code"),
      description: parseText(input.description, "description", 2000, false),
    });
    await recordActivity(pool, {
      actorId: result.user.id,
      entityType: "environment",
      entityId: environment.id,
      action: "environment.created",
      details: { projectId, code: environment.code, source: "api" },
    });
    return NextResponse.json({ environment }, { status: 201 });
  } catch (error) {
    const pg = error as { code?: string };
    if (pg.code === "23505") return NextResponse.json({ error: "A record with that code already exists." }, { status: 409 });
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid request." }, { status: 400 });
  }
}
