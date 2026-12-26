import { NextResponse } from "next/server";
import { requireApiUser } from "../../../lib/auth/api";
import { listTestCasesForUser, createTestCase } from "../../../lib/data/test-cases";
import { canAccessModule } from "../../../lib/data/access";
import { pool } from "../../../lib/db";
import { recordActivity } from "../../../lib/data/activity";
import { parseId, parseText } from "../projects/_validation";

const types = ["MANUAL", "AUTOMATED"] as const;
const priorities = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
const statuses = ["DRAFT", "ACTIVE", "ARCHIVED"] as const;

export async function GET(request: Request) {
  const result = await requireApiUser();
  if (result.error) return result.error;
  const url = new URL(request.url);
  const projectIdRaw = url.searchParams.get("projectId");
  const projectId = projectIdRaw && /^\d+$/.test(projectIdRaw) ? Number(projectIdRaw) : undefined;
  const cases = await listTestCasesForUser(result.user, { projectId });
  return NextResponse.json({ testCases: cases });
}

export async function POST(request: Request) {
  const result = await requireApiUser();
  if (result.error) return result.error;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const input = (body ?? {}) as Record<string, unknown>;
  try {
    const projectId = parseId(input.projectId, "projectId");
    const moduleId = parseId(input.moduleId, "moduleId");
    const title = parseText(input.title, "title", 200);
    const description = parseText(input.description, "description", 5000, false);
    const preconditions = parseText(input.preconditions, "preconditions", 5000, false);
    const expectedResult = parseText(input.expectedResult, "expectedResult", 5000, false);
    const testType = parseText(input.testType, "testType", 20).toUpperCase();
    const priority = parseText(input.priority ?? "MEDIUM", "priority", 20).toUpperCase();
    const severity = parseText(input.severity ?? "MEDIUM", "severity", 20).toUpperCase();
    const status = parseText(input.status ?? "ACTIVE", "status", 20).toUpperCase();
    if (!types.includes(testType as typeof types[number])) return NextResponse.json({ error: "testType is invalid." }, { status: 400 });
    if (!priorities.includes(priority as typeof priorities[number])) return NextResponse.json({ error: "priority is invalid." }, { status: 400 });
    if (!priorities.includes(severity as typeof priorities[number])) return NextResponse.json({ error: "severity is invalid." }, { status: 400 });
    if (!statuses.includes(status as typeof statuses[number])) return NextResponse.json({ error: "status is invalid." }, { status: 400 });

    const mod = await pool.query("SELECT id FROM modules WHERE id = $1 AND project_id = $2 AND is_active = TRUE", [moduleId, projectId]);
    if ((mod.rowCount ?? 0) === 0) return NextResponse.json({ error: "Module not found in this project." }, { status: 400 });

    const allowed = await canAccessModule(result.user, { moduleId, projectId });
    if (!allowed) return NextResponse.json({ error: "Not found." }, { status: 404 });

    const caseId = await createTestCase({
      projectId, moduleId, title, description, preconditions, expectedResult,
      testType: testType as "MANUAL" | "AUTOMATED",
      priority, severity, status,
      ownerId: null,
      steps: [],
      createdBy: result.user.id,
    });
    await recordActivity(pool, { actorId: result.user.id, entityType: "test_case", entityId: caseId, action: "test_case.created", details: { projectId, moduleId, source: "api" } });
    return NextResponse.json({ testCaseId: caseId }, { status: 201 });
  } catch (error) {
    const pg = error as { code?: string };
    if (pg.code === "23503") return NextResponse.json({ error: "Related record not found." }, { status: 400 });
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid request." }, { status: 400 });
  }
}
