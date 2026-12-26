import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  connect: vi.fn(),
  query: vi.fn(),
  release: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("../../lib/db", () => ({
  pool: { connect: mocks.connect },
}));

import { recordCiWebhookEvent } from "../../lib/data/webhooks";
import type { CiWebhookPayload } from "../../lib/webhooks/payload";

const payload: CiWebhookPayload = {
  projectId: 1,
  source: "github-actions",
  event: "RUN_FAILED",
  externalId: "build-123",
  runName: "Nightly smoke",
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
};

describe("CI webhook event recording", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.query.mockImplementation(async (sql: string) => {
      if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK") return { rows: [] };
      if (sql.includes("FROM ci_webhook_configs")) {
        return { rows: [{ source_name: "github-actions", allowed_events: ["RUN_FAILED"] }] };
      }
      if (sql.includes("FROM ci_webhook_events")) return { rows: [] };
      if (sql.includes("INSERT INTO test_runs")) return { rows: [{ id: 99 }] };
      return { rows: [] };
    });
    mocks.connect.mockResolvedValue({ query: mocks.query, release: mocks.release });
  });

  it("creates a real WEBHOOK run with the mapped status", async () => {
    const result = await recordCiWebhookEvent(payload);

    expect(result).toEqual({ runId: 99, duplicate: false });
    const insertCall = mocks.query.mock.calls.find((call) => String(call[0]).includes("INSERT INTO test_runs"));
    expect(String(insertCall?.[0])).toContain("'WEBHOOK'");
    expect(insertCall?.[1]).toContain("FAILED");
    expect(mocks.query).toHaveBeenCalledWith("COMMIT");
    expect(mocks.release).toHaveBeenCalled();
  });

  it("returns the original run for a replayed event", async () => {
    mocks.query.mockImplementation(async (sql: string) => {
      if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK") return { rows: [] };
      if (sql.includes("FROM ci_webhook_configs")) return { rows: [{ source_name: "github-actions", allowed_events: ["RUN_FAILED"] }] };
      if (sql.includes("FROM ci_webhook_events")) return { rows: [{ run_id: 42 }] };
      return { rows: [] };
    });

    const result = await recordCiWebhookEvent(payload);

    expect(result).toEqual({ runId: 42, duplicate: true });
    expect(mocks.query.mock.calls.some((call) => String(call[0]).includes("INSERT INTO test_runs"))).toBe(false);
  });

  it("rejects payloads with no matching active configuration", async () => {
    mocks.query.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM ci_webhook_configs")) return { rows: [] };
      return { rows: [] };
    });

    const result = await recordCiWebhookEvent(payload);

    expect(result).toBeNull();
    expect(mocks.query).toHaveBeenCalledWith("ROLLBACK");
    expect(mocks.release).toHaveBeenCalled();
  });
});
