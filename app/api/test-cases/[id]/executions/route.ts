import { NextResponse } from "next/server";
import { requireApiUser } from "../../../../../lib/auth/api";
import { getTestCaseById } from "../../../../../lib/data/test-cases";
import { canAccessModule } from "../../../../../lib/data/access";
import { listManualExecutionsForCase, createManualExecution } from "../../../../../lib/data/manual-executions";
import { recordActivity } from "../../../../../lib/data/activity";
import { pool } from "../../../../../lib/db";
import { parseText } from "../../../projects/_validation";

type Ctx = { params: Promise<{ id: string }> };
function parseIdParam(id: string) { return /^\d+$/.test(id) && Number(id) > 0 ? Number(id) : null; }
const statuses = ["DRAFT", "PASS", "FAIL", "BLOCKED", "SKIPPED"] as const;

export async function GET(_request: Request, ctx: Ctx) {
  const result = await requireApiUser();
  if (result.error) return result.error;
  const { id } = await ctx.params;
  const caseId = parseIdParam(id);
  if (!caseId) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const testCase = await getTestCaseById(result.user, caseId);
  if (!testCase) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const executions = await listManualExecutionsForCase(result.user, caseId);
  return NextResponse.json({ executions });
}

export async function POST(request: Request, ctx: Ctx) {
  const result = await requireApiUser();
  if (result.error) return result.error;
  const { id } = await ctx.params;
  const caseId = parseIdParam(id);
  if (!caseId) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const testCase = await getTestCaseById(result.user, caseId);
  if (!testCase) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const allowed = await canAccessModule(result.user, { moduleId: testCase.moduleId, projectId: testCase.projectId });
  if (!allowed) return NextResponse.json({ error: "Not found." }, { status: 404 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const input = (body ?? {}) as Record<string, unknown>;
  try {
    const status = parseText(input.status ?? "DRAFT", "status", 20).toUpperCase();
    if (!statuses.includes(status as typeof statuses[number])) return NextResponse.json({ error: "status is invalid." }, { status: 400 });
    const expectedResult = parseText(input.expectedResult, "expectedResult", 5000, false) || testCase.expectedResult;
    const actualResult = parseText(input.actualResult, "actualResult", 5000, false);
    const comments = parseText(input.comments, "comments", 5000, false);
    const isFinal = Boolean(input.isFinal);
    if (isFinal && status === "DRAFT") return NextResponse.json({ error: "Final execution must have a real result status." }, { status: 400 });
    if (isFinal && !actualResult) return NextResponse.json({ error: "Actual result is required when finalizing an execution." }, { status: 400 });

    const executionId = await createManualExecution({
      testCaseId: caseId,
      projectId: testCase.projectId,
      moduleId: testCase.moduleId,
      testerId: result.user.id,
      status: status as typeof statuses[number],
      expectedResult,
      actualResult,
      comments,
      isFinal,
    });
    await recordActivity(pool, { actorId: result.user.id, entityType: "manual_test_execution", entityId: executionId, action: "manual_execution.created", details: { caseId, status, isFinal, source: "api" } });
    return NextResponse.json({ executionId }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid request." }, { status: 400 });
  }
}
