export const ciWebhookEvents = ["RUN_COMPLETED", "RUN_FAILED", "RUN_CANCELLED"] as const;
export type CiWebhookEvent = (typeof ciWebhookEvents)[number];

export type CiWebhookPayload = {
  projectId: number;
  source: string;
  event: CiWebhookEvent;
  externalId: string;
  runName: string;
  moduleId: number | null;
  assignmentId: number | null;
  assignmentKind?: "PROJECT" | "MODULE";
  testingAssignmentId?: number | null;
  actor: string;
  branch: string;
  commitSha: string;
  pullRequestUrl: string;
  reportUrl: string;
  minimumGateStatus: "PASSED" | "FAILED" | "SKIPPED" | "";
  testSuiteStatus: "PASSED" | "FAILED" | "SKIPPED" | "";
  testsTotal: number | null;
  testsPassed: number | null;
  testsFailed: number | null;
  testsSkipped: number | null;
  logs?: string;
};

const allowedKeys = new Set([
  "projectId", "source", "event", "externalId", "runName", "moduleId", "assignmentId", "assignmentKind", "testingAssignmentId",
  "actor", "branch", "commitSha", "pullRequestUrl", "reportUrl", "minimumGateStatus",
  "testSuiteStatus", "testsTotal", "testsPassed", "testsFailed", "testsSkipped", "logs",
]);

function optionalId(value: unknown, name: string): number | null {
  if (value === undefined || value === null || String(value).trim() === "") return null;
  const raw = String(value).trim();
  if (!/^\d+$/.test(raw)) throw new Error(`${name} is invalid.`);
  const id = Number(raw);
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error(`${name} is invalid.`);
  return id;
}

function optionalCount(value: unknown, name: string): number | null {
  if (value === undefined || value === null || String(value).trim() === "") return null;
  const raw = String(value).trim();
  if (!/^\d+$/.test(raw)) throw new Error(`${name} is invalid.`);
  const count = Number(raw);
  if (!Number.isSafeInteger(count) || count < 0 || count > 10_000_000) throw new Error(`${name} is invalid.`);
  return count;
}

function optionalStatus(value: unknown, name: string): "PASSED" | "FAILED" | "SKIPPED" | "" {
  if (value === undefined || value === null || String(value).trim() === "") return "";
  const status = String(value).trim().toUpperCase();
  if (status !== "PASSED" && status !== "FAILED" && status !== "SKIPPED") {
    throw new Error(`${name} is invalid.`);
  }
  return status;
}

function optionalHttpsUrl(value: unknown, name: string): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  if (raw.length > 500) throw new Error(`${name} is too long.`);
  let url: URL;
  try { url = new URL(raw); } catch { throw new Error(`${name} must be a valid HTTPS URL.`); }
  if (url.protocol !== "https:" || url.username || url.password) {
    throw new Error(`${name} must be a valid HTTPS URL without credentials.`);
  }
  return url.toString();
}

export function isCiWebhookEvent(value: unknown): value is CiWebhookEvent {
  return (ciWebhookEvents as readonly unknown[]).includes(value);
}

/** Strict allowlisted shape: unknown fields are rejected, not silently trusted. */
export function parseCiWebhookPayload(raw: unknown): CiWebhookPayload {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Webhook body must be a JSON object.");
  }
  const input = raw as Record<string, unknown>;
  for (const key of Object.keys(input)) {
    if (!allowedKeys.has(key)) throw new Error(`Unexpected field: ${key}`);
  }

  const projectRaw = String(input.projectId ?? "").trim();
  if (!/^\d+$/.test(projectRaw)) throw new Error("projectId is invalid.");
  const projectId = Number(projectRaw);
  if (!Number.isSafeInteger(projectId) || projectId <= 0) throw new Error("projectId is invalid.");

  const source = String(input.source ?? "").trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(source)) throw new Error("source is invalid.");

  if (!isCiWebhookEvent(input.event)) throw new Error("event is not allowed.");

  const externalId = String(input.externalId ?? "").trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/.test(externalId)) {
    throw new Error("externalId is invalid.");
  }

  const rawName = input.runName === undefined ? "" : String(input.runName).trim();
  if (rawName.length > 120) throw new Error("runName is too long.");
  if (rawName && !/^[\w .:/#()-]+$/.test(rawName)) throw new Error("runName is invalid.");

  const actor = String(input.actor ?? "").trim();
  if (actor.length > 100 || /[\r\n\0]/.test(actor)) throw new Error("actor is invalid.");
  const branch = String(input.branch ?? "").trim();
  if (branch.length > 255 || /[\r\n\0]/.test(branch)) throw new Error("branch is invalid.");
  const commitSha = String(input.commitSha ?? "").trim();
  if (commitSha && !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(commitSha)) throw new Error("commitSha is invalid.");

  const testsTotal = optionalCount(input.testsTotal, "testsTotal");
  const testsPassed = optionalCount(input.testsPassed, "testsPassed");
  const testsFailed = optionalCount(input.testsFailed, "testsFailed");
  const testsSkipped = optionalCount(input.testsSkipped, "testsSkipped");
  const assignmentKind = input.assignmentKind === undefined ? "MODULE" : String(input.assignmentKind).toUpperCase();
  if (assignmentKind !== "PROJECT" && assignmentKind !== "MODULE") throw new Error("assignmentKind is invalid.");
  if ([testsTotal, testsPassed, testsFailed, testsSkipped].some((count) => count !== null) &&
      [testsTotal, testsPassed, testsFailed, testsSkipped].some((count) => count === null)) {
    throw new Error("All test counts must be provided together.");
  }
  if (testsTotal !== null && testsPassed !== null && testsFailed !== null && testsSkipped !== null &&
      testsPassed + testsFailed + testsSkipped > testsTotal) {
    throw new Error("Test counts exceed testsTotal.");
  }

  const rawLogs = input.logs === undefined || input.logs === null ? "" : String(input.logs).replace(/\r\n/g, "\n");
  if (rawLogs.length > 100_000 || /[\0]/.test(rawLogs)) throw new Error("logs is invalid.");

  return {
    projectId,
    source,
    event: input.event,
    externalId,
    runName: rawName || `CI ${input.event}`,
    moduleId: optionalId(input.moduleId, "moduleId"),
    assignmentId: optionalId(input.assignmentId, "assignmentId"),
    assignmentKind,
    testingAssignmentId: optionalId(input.testingAssignmentId, "testingAssignmentId"),
    actor,
    branch,
    commitSha,
    pullRequestUrl: optionalHttpsUrl(input.pullRequestUrl, "pullRequestUrl"),
    reportUrl: optionalHttpsUrl(input.reportUrl, "reportUrl"),
    minimumGateStatus: optionalStatus(input.minimumGateStatus, "minimumGateStatus"),
    testSuiteStatus: optionalStatus(input.testSuiteStatus, "testSuiteStatus"),
    testsTotal,
    testsPassed,
    testsFailed,
    testsSkipped,
    ...(rawLogs ? { logs: rawLogs } : {}),
  };
}
