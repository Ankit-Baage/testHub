import { NextResponse } from "next/server";
import { userMustChangePassword } from "../../../../lib/auth/users";
import { authenticateDevqToken, DevqError, isDevqShareAllowed, recordDevqShare, type DevqShareInput } from "../../../../lib/data/devq";

function parseCount(value: unknown): number | null | undefined {
  if (value === null || value === undefined) return null;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 || value > 10_000_000) return undefined;
  return value;
}

function parseInput(value: unknown): DevqShareInput | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const body = value as Record<string, unknown>;
  const projectCode = String(body.projectCode ?? "").trim();
  const moduleCode = String(body.moduleCode ?? "").trim() || null;
  const assignmentIdRaw = body.assignmentId === null || body.assignmentId === undefined || String(body.assignmentId).trim() === "" ? null : String(body.assignmentId).trim();
  const assignmentId = assignmentIdRaw === null ? null : Number(assignmentIdRaw);
  const assignmentKindRaw = body.assignmentKind === null || body.assignmentKind === undefined || String(body.assignmentKind).trim() === "" ? null : String(body.assignmentKind).trim().toUpperCase();
  const assignmentKind = assignmentKindRaw === "PROJECT" || assignmentKindRaw === "MODULE" ? assignmentKindRaw : null;
  const status = body.status;
  const commandLabel = String(body.commandLabel ?? "").trim();
  const durationMs = body.durationMs;
  const branch = String(body.branch ?? "").trim();
  const commitSha = String(body.commitSha ?? "").trim();
  const repository = String(body.repository ?? "").trim();
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(projectCode) || (moduleCode && !/^[A-Za-z0-9_-]{1,64}$/.test(moduleCode))) return null;
  if (assignmentIdRaw !== null && (!/^\d+$/.test(assignmentIdRaw) || !Number.isSafeInteger(assignmentId) || assignmentId! <= 0 || !assignmentKind)) return null;
  if (assignmentIdRaw === null && assignmentKindRaw !== null) return null;
  if (status !== "PASSED" && status !== "FAILED") return null;
  if (!commandLabel || commandLabel.length > 120 || /[\r\n\0]/.test(commandLabel)) return null;
  if (typeof durationMs !== "number" || !Number.isSafeInteger(durationMs) || durationMs < 0 || durationMs > 10_800_000) return null;
  if (branch.length > 255 || /[\r\n\0]/.test(branch)) return null;
  if (commitSha && !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(commitSha)) return null;
  if (repository.length > 500 || /[\r\n\0]/.test(repository)) return null;
  const testsTotal = parseCount(body.testsTotal);
  const testsPassed = parseCount(body.testsPassed);
  const testsFailed = parseCount(body.testsFailed);
  const testsSkipped = parseCount(body.testsSkipped);
  if ([testsTotal, testsPassed, testsFailed, testsSkipped].some((count) => count === undefined)) return null;
  const counts = [testsTotal, testsPassed, testsFailed, testsSkipped];
  if (counts.some((count) => count === null) && counts.some((count) => count !== null)) return null;
  if (testsTotal !== null && testsPassed !== null && testsFailed !== null && testsSkipped !== null &&
      testsTotal !== undefined && testsPassed !== undefined && testsFailed !== undefined && testsSkipped !== undefined &&
      testsPassed + testsFailed + testsSkipped > testsTotal) return null;
  return { projectCode, moduleCode, assignmentId, assignmentKind, status, commandLabel, durationMs, branch, commitSha, repository,
    testsTotal: testsTotal ?? null, testsPassed: testsPassed ?? null, testsFailed: testsFailed ?? null, testsSkipped: testsSkipped ?? null };
}

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization") ?? "";
  const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization);
  if (!match) return NextResponse.json({ error: "Run DevQ sign-in before sharing a result." }, { status: 401 });
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 8_192) return NextResponse.json({ error: "Result payload is too large." }, { status: 413 });
  let body: unknown;
  try {
    const text = await request.text();
    if (new TextEncoder().encode(text).byteLength > 8_192) return NextResponse.json({ error: "Result payload is too large." }, { status: 413 });
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Invalid result JSON." }, { status: 400 });
  }
  const input = parseInput(body);
  if (!input) return NextResponse.json({ error: "The DevQ result is invalid." }, { status: 400 });
  try {
    const user = await authenticateDevqToken(match[1]);
    if (await userMustChangePassword(user.id)) return NextResponse.json({ error: "Change your temporary password before sharing a result." }, { status: 403 });
    if (!isDevqShareAllowed(user.role)) return NextResponse.json({ error: "Your role cannot share DevQ test results." }, { status: 403 });
    const result = await recordDevqShare(user, input);
    return NextResponse.json({ runId: result.runId, scope: result.scope, submittedForReview: result.submittedForReview }, { status: 201 });
  } catch (error) {
    if (error instanceof DevqError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[devq] could not record shared test result", error);
    return NextResponse.json({ error: "DevQ could not save this test result." }, { status: 500 });
  }
}
