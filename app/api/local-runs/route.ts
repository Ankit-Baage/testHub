import { NextResponse } from "next/server";
import { LocalRunError, recordLocalRun, type LocalRunInput } from "../../../lib/data/local-runs";

function count(value: unknown): number | null | undefined {
  if (value === null || value === undefined) return null;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 || value > 10_000_000) return undefined;
  return value;
}

function parseInput(raw: unknown): LocalRunInput | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const body = raw as Record<string, unknown>;
  const status = body.status;
  if (status !== "PASSED" && status !== "FAILED") return null;
  const commandLabel = String(body.commandLabel ?? "").trim();
  if (!commandLabel || commandLabel.length > 120 || /[\r\n\0]/.test(commandLabel)) return null;
  const durationMs = body.durationMs;
  if (typeof durationMs !== "number" || !Number.isSafeInteger(durationMs) || durationMs < 0 || durationMs > 10_800_000) return null;
  const branch = String(body.branch ?? "").trim();
  if (branch.length > 255 || /[\r\n\0]/.test(branch)) return null;
  const commitSha = String(body.commitSha ?? "").trim();
  if (commitSha && !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(commitSha)) return null;
  const testsTotal = count(body.testsTotal);
  const testsPassed = count(body.testsPassed);
  const testsFailed = count(body.testsFailed);
  const testsSkipped = count(body.testsSkipped);
  if ([testsTotal, testsPassed, testsFailed, testsSkipped].some((value) => value === undefined)) return null;
  const counts = [testsTotal, testsPassed, testsFailed, testsSkipped];
  if (counts.some((value) => value === null) && counts.some((value) => value !== null)) return null;
  if (testsTotal !== null && testsTotal !== undefined && testsPassed !== null && testsPassed !== undefined &&
      testsFailed !== null && testsFailed !== undefined && testsSkipped !== null && testsSkipped !== undefined &&
      testsPassed + testsFailed + testsSkipped > testsTotal) return null;
  if (status === "PASSED" && testsFailed !== null && testsFailed !== undefined && testsFailed > 0) return null;
  return {
    status,
    commandLabel,
    durationMs,
    branch,
    commitSha,
    testsTotal: testsTotal ?? null,
    testsPassed: testsPassed ?? null,
    testsFailed: testsFailed ?? null,
    testsSkipped: testsSkipped ?? null,
  };
}

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization") ?? "";
  const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization);
  if (!match) return NextResponse.json({ error: "A valid one-time local-run token is required." }, { status: 401 });
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 8_192) return NextResponse.json({ error: "Local run payload is too large." }, { status: 413 });

  let raw: unknown;
  try {
    const body = await request.text();
    if (new TextEncoder().encode(body).byteLength > 8_192) return NextResponse.json({ error: "Local run payload is too large." }, { status: 413 });
    raw = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const input = parseInput(raw);
  if (!input) return NextResponse.json({ error: "Local run result is invalid." }, { status: 400 });

  try {
    const result = await recordLocalRun(match[1], input);
    return NextResponse.json({ runId: result.runId }, { status: 201 });
  } catch (error) {
    if (error instanceof LocalRunError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[local-run] could not record result", error);
    return NextResponse.json({ error: "Local test result could not be recorded." }, { status: 500 });
  }
}
