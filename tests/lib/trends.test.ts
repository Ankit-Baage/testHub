import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("../../lib/db", () => ({
  pool: { query: mocks.query },
}));

import { getTrendsOverview, parseTrendRange } from "../../lib/data/trends";

describe("trend aggregation", () => {
  beforeEach(() => vi.clearAllMocks());

  it("parses only allowed ranges", () => {
    expect(parseTrendRange("7")).toBe(7);
    expect(parseTrendRange("30")).toBe(30);
    expect(parseTrendRange("90")).toBe(90);
    expect(parseTrendRange("1000")).toBe(30);
    expect(parseTrendRange(undefined)).toBe(30);
  });

  it("fills empty day buckets and totals real rows for a scoped tester", async () => {
    const today = new Date().toISOString().slice(0, 10);
    mocks.query
      .mockResolvedValueOnce({ rows: [{ day: today, status: "PASS", count: 2 }, { day: today, status: "FAIL", count: 1 }] })
      .mockResolvedValueOnce({ rows: [{ day: today, status: "COMPLETED", count: 1 }] })
      .mockResolvedValueOnce({ rows: [] });

    const result = await getTrendsOverview({ id: "2", role: "tester" }, { days: 7 });

    expect(result.scope).toBe("tester");
    expect(result.days).toBe(7);
    expect(result.series).toHaveLength(3);
    expect(result.series[0].points).toHaveLength(7);
    expect(result.series[0].points[6].date).toBe(today);
    expect(result.series[0].points[6].total).toBe(3);
    expect(result.series[0].totals).toMatchObject({ PASS: 2, FAIL: 1 });
    expect(result.series[0].total).toBe(3);
    expect(result.series[2].total).toBe(0);

    expect(mocks.query).toHaveBeenCalledTimes(3);
    for (const call of mocks.query.mock.calls) {
      expect(call[1]).toEqual([7, "2"]);
    }
    expect(String(mocks.query.mock.calls[0][0])).toContain("me.tester_id = $2");
    expect(String(mocks.query.mock.calls[1][0])).toContain("project_assignments");
    expect(String(mocks.query.mock.calls[2][0])).toContain("r.author_id = $2");
  });

  it("adds project scope and name when a project filter is supplied", async () => {
    const today = new Date().toISOString().slice(0, 10);
    mocks.query
      .mockResolvedValueOnce({ rows: [{ day: today, status: "PASS", count: 1 }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ name: "Project Alpha" }] });

    const result = await getTrendsOverview({ id: "1", role: "admin" }, { days: 30, projectId: 9 });

    expect(result.projectName).toBe("Project Alpha");
    expect(result.series[0].total).toBe(1);
    expect(mocks.query.mock.calls[0][1]).toEqual([30, 9]);
    expect(String(mocks.query.mock.calls[0][0])).toContain("me.project_id = $2");
  });
});
