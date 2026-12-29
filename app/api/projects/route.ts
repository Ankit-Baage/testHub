import { NextResponse } from "next/server";
import { requireApiTechLead, requireApiUser } from "../../../lib/auth/api";
import { listProjectsForUser, createProject } from "../../../lib/data/projects";
import { getDefaultOrganizationId } from "../../../lib/data/organization";
import { recordActivity } from "../../../lib/data/activity";
import { pool } from "../../../lib/db";
import { parseCode, parseText } from "./_validation";

export async function GET() {
  const result = await requireApiUser();
  if (result.error) return result.error;
  const projects = await listProjectsForUser(result.user);
  return NextResponse.json({ projects });
}

export async function POST(request: Request) {
  const result = await requireApiTechLead();
  if (result.error) return result.error;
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
    const organizationId = await getDefaultOrganizationId();
    const project = await createProject({
      organizationId,
      name,
      code,
      description,
      createdBy: result.user.id,
      techLeadId: Number(result.user.id),
    });
    await recordActivity(pool, {
      actorId: result.user.id,
      entityType: "project",
      entityId: project.id,
      action: "project.created",
      details: { code: project.code, name: project.name, source: "api" },
    });
    return NextResponse.json({ project }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid request.";
    const pg = error as { code?: string };
    if (pg.code === "23505") return NextResponse.json({ error: "A record with that code already exists." }, { status: 409 });
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
