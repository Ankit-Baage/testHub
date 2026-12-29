import { NextResponse } from "next/server";
import { requireApiTechLead, requireApiUser } from "../../../../lib/auth/api";
import { getProjectById, updateProject } from "../../../../lib/data/projects";
import { recordActivity } from "../../../../lib/data/activity";
import { pool } from "../../../../lib/db";
import { parseCode, parseText } from "../_validation";

type Ctx = { params: Promise<{ id: string }> };

function parseIdParam(id: string): number | null {
  if (!/^\d+$/.test(id)) return null;
  const n = Number(id);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export async function GET(_request: Request, ctx: Ctx) {
  const result = await requireApiUser();
  if (result.error) return result.error;
  const { id } = await ctx.params;
  const projectId = parseIdParam(id);
  if (!projectId) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const project = await getProjectById(result.user, projectId);
  if (!project) return NextResponse.json({ error: "Not found." }, { status: 404 });
  return NextResponse.json({ project });
}

export async function PATCH(request: Request, ctx: Ctx) {
  const result = await requireApiTechLead();
  if (result.error) return result.error;
  const { id } = await ctx.params;
  const projectId = parseIdParam(id);
  if (!projectId) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const ownedProject = await getProjectById(result.user, projectId);
  if (!ownedProject) return NextResponse.json({ error: "Not found." }, { status: 404 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const input = (body ?? {}) as Record<string, unknown>;
  try {
    const name = parseText(input.name, "name", 120);
    const code = parseCode(input.code, "code");
    const description = parseText(input.description, "description", 2000, false);
    const status = parseText(input.status, "status", 20);
    if (status !== "ACTIVE" && status !== "ARCHIVED") {
      return NextResponse.json({ error: "status is invalid." }, { status: 400 });
    }
    const project = await updateProject({ projectId, name, code, description, status });
    if (!project) return NextResponse.json({ error: "Not found." }, { status: 404 });
    await recordActivity(pool, {
      actorId: result.user.id,
      entityType: "project",
      entityId: project.id,
      action: "project.updated",
      details: { code: project.code, status: project.status, source: "api" },
    });
    return NextResponse.json({ project });
  } catch (error) {
    const pg = error as { code?: string };
    if (pg.code === "23505") return NextResponse.json({ error: "A record with that code already exists." }, { status: 409 });
    const message = error instanceof Error ? error.message : "Invalid request.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
