import { describe, expect, it } from "vitest";

import { parseCiWebhookPayload } from "../../lib/webhooks/payload";

const valid = {
  projectId: 1,
  source: "github-actions",
  event: "RUN_FAILED",
  externalId: "build-123",
};

describe("CI webhook payload validation", () => {
  it("accepts the allowlisted shape and defaults the run name", () => {
    expect(parseCiWebhookPayload(valid)).toEqual({
      ...valid,
      runName: "CI RUN_FAILED",
      moduleId: null,
      assignmentId: null,
      actor: "",
      branch: "",
      commitSha: "",
      pullRequestUrl: "",
      reportUrl: "",
      minimumGateStatus: "",
      testSuiteStatus: "",
      testsTotal: null,
      testsPassed: null,
      testsFailed: null,
      testsSkipped: null,
    });
    expect(parseCiWebhookPayload({ ...valid, runName: "Nightly smoke" }).runName).toBe("Nightly smoke");
  });

  it("accepts detailed CI test results and branch/assignment metadata", () => {
    const detailed = {
      ...valid,
      event: "RUN_COMPLETED" as const,
      moduleId: 4,
      assignmentId: 9,
      actor: "qa-tester",
      branch: "qa/tests/auth",
      commitSha: "0123456789abcdef0123456789abcdef01234567",
      pullRequestUrl: "https://github.com/org/repo/pull/12",
      reportUrl: "https://github.com/org/repo/actions/runs/999",
      minimumGateStatus: "PASSED",
      testSuiteStatus: "PASSED",
      testsTotal: 10,
      testsPassed: 9,
      testsFailed: 0,
      testsSkipped: 1,
    };
    const parsed = parseCiWebhookPayload(detailed);
    expect(parsed.branch).toBe("qa/tests/auth");
    expect(parsed.testsTotal).toBe(10);
    expect(parsed.testsPassed).toBe(9);
    expect(parsed.moduleId).toBe(4);
    expect(parsed.assignmentId).toBe(9);
  });

  it("accepts captured test logs", () => {
    const parsed = parseCiWebhookPayload({ ...valid, logs: "$ npm test\nTests: 3 passed, 3 total\r\n" });
    expect(parsed.logs).toBe("$ npm test\nTests: 3 passed, 3 total\n");
    expect(() => parseCiWebhookPayload({ ...valid, logs: "x".repeat(100_001) })).toThrow(/logs/);
  });

  it("rejects unknown fields", () => {
    expect(() => parseCiWebhookPayload({ ...valid, unexpected: true })).toThrow(/Unexpected field/);
  });

  it("rejects invalid identifiers, sources and events", () => {
    expect(() => parseCiWebhookPayload({ ...valid, projectId: "abc" })).toThrow(/projectId/);
    expect(() => parseCiWebhookPayload({ ...valid, source: "bad source!" })).toThrow(/source/);
    expect(() => parseCiWebhookPayload({ ...valid, event: "RUN_STARTED" })).toThrow(/event/);
    expect(() => parseCiWebhookPayload({ ...valid, externalId: "" })).toThrow(/externalId/);
    expect(() => parseCiWebhookPayload({ ...valid, runName: "x".repeat(121) })).toThrow(/runName/);
  });

  it("rejects non-object bodies", () => {
    expect(() => parseCiWebhookPayload(null)).toThrow(/JSON object/);
    expect(() => parseCiWebhookPayload([])).toThrow(/JSON object/);
  });
});
