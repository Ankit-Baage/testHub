import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("../../lib/db", () => ({
  pool: { query: mocks.query },
}));

import { evaluateProjectQualityGates } from "../../lib/data/quality-gates";

describe("quality gate evaluation", () => {
  beforeEach(() => vi.clearAllMocks());

  it("evaluates enabled policies from real records", async () => {
    mocks.query
      // listQualityGatePolicies
      .mockResolvedValueOnce({
        rows: [
          { id: 1, project_id: 10, name: "No failures", policy_type: "NO_FAILED_MANUAL_EXECUTIONS", is_enabled: true, config: {}, created_by: "1", created_at: new Date(), updated_at: new Date() },
          { id: 2, project_id: 10, name: "Latest run ok", policy_type: "LATEST_RUN_COMPLETED", is_enabled: true, config: {}, created_by: "1", created_at: new Date(), updated_at: new Date() },
          { id: 3, project_id: 10, name: "No pending reviews", policy_type: "NO_PENDING_REPORT_REVIEWS", is_enabled: false, config: {}, created_by: "1", created_at: new Date(), updated_at: new Date() },
        ],
      })
      // NO_FAILED_MANUAL_EXECUTIONS count
      .mockResolvedValueOnce({ rows: [{ count: 2 }] })
      // LATEST_RUN_COMPLETED latest run
      .mockResolvedValueOnce({ rows: [{ id: 77, status: "FAILED", name: "Nightly", finished_at: null, created_at: new Date() }] });

    const result = await evaluateProjectQualityGates(10);

    expect(result).toHaveLength(3);
    expect(result[0]).toMatchObject({ policyId: 1, status: "FAIL", enabled: true });
    expect(result[0].reason).toContain("2");
    expect(result[1]).toMatchObject({ policyId: 2, status: "FAIL", enabled: true });
    expect(result[1].evidence).toMatchObject({ latestRunId: 77, latestRunStatus: "FAILED" });
    expect(result[2]).toMatchObject({ policyId: 3, status: "NOT_APPLICABLE", enabled: false });
  });

  it("returns pass/not-applicable when there are no blocking records", async () => {
    mocks.query
      .mockResolvedValueOnce({
        rows: [
          { id: 1, project_id: 10, name: "No failures", policy_type: "NO_FAILED_MANUAL_EXECUTIONS", is_enabled: true, config: {}, created_by: "1", created_at: new Date(), updated_at: new Date() },
          { id: 2, project_id: 10, name: "Latest run ok", policy_type: "LATEST_RUN_COMPLETED", is_enabled: true, config: {}, created_by: "1", created_at: new Date(), updated_at: new Date() },
        ],
      })
      .mockResolvedValueOnce({ rows: [{ count: 0 }] })
      .mockResolvedValueOnce({ rows: [] });

    const result = await evaluateProjectQualityGates(10);
    expect(result[0]).toMatchObject({ status: "PASS" });
    expect(result[1]).toMatchObject({ status: "NOT_APPLICABLE" });
  });
});
