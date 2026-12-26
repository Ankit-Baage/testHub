import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  release: vi.fn(),
  connect: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("../../lib/db", () => ({
  pool: { query: mocks.query, connect: mocks.connect },
}));

import { createReport, createReportVersion } from "../../lib/data/reports";

describe("report versioning", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.connect.mockResolvedValue({ query: mocks.query, release: mocks.release });
  });

  it("creates a new report with version 1 and links selected executions/runs", async () => {
    mocks.query
      .mockResolvedValueOnce({ rows: [] }) // BEGIN
      .mockResolvedValueOnce({ rows: [{ id: 55 }] }) // insert report
      .mockResolvedValueOnce({ rows: [{ id: 101, status: "PASS" }, { id: 102, status: "FAIL" }] }) // manual execs
      .mockResolvedValueOnce({ rows: [{ id: 201 }] }) // runs
      .mockResolvedValueOnce({ rows: [{ id: 900 }] }) // insert version
      .mockResolvedValueOnce({ rows: [] }) // link exec 101
      .mockResolvedValueOnce({ rows: [] }) // link exec 102
      .mockResolvedValueOnce({ rows: [] }) // link run 201
      .mockResolvedValueOnce({ rows: [] }) // update report latest_version_id
      .mockResolvedValueOnce({ rows: [] }); // COMMIT

    const reportId = await createReport({
      projectId: 7,
      moduleId: 8,
      authorId: "2",
      title: "Sprint report",
      summary: "Summary",
      issues: "",
      observations: "",
      recommendation: "",
      environmentName: "staging",
      buildVersion: "1.0.0",
      testingDate: "2026-12-18",
      sourceScope: "BOTH",
      manualExecutionIds: [101, 102],
      runIds: [201],
      submit: true,
    });

    expect(reportId).toBe(55);

    const versionInsertCall = mocks.query.mock.calls.find((c: unknown[]) => String(c[0]).includes("INSERT INTO test_report_versions"));
    expect(versionInsertCall).toBeTruthy();
    expect(versionInsertCall?.[1]).toEqual(expect.arrayContaining([55, "2", "Sprint report", "BOTH", 1, 1, 0, 0, true]));

    const updateReportCall = mocks.query.mock.calls.find((c: unknown[]) => String(c[0]).includes("UPDATE test_reports SET latest_version_id"));
    expect(updateReportCall?.[1]).toEqual([55, 900]);
  });

  it("creates a new version without mutating previous versions", async () => {
    mocks.query
      .mockResolvedValueOnce({ rows: [] }) // BEGIN
      .mockResolvedValueOnce({ rows: [{ id: 55, author_id: "2", status: "CHANGES_REQUESTED" }] }) // select report FOR UPDATE
      .mockResolvedValueOnce({ rows: [{ max_v: 2 }] }) // max version
      .mockResolvedValueOnce({ rows: [{ id: 101, status: "PASS" }] }) // execs (runIds empty => no runs query)
      .mockResolvedValueOnce({ rows: [{ id: 901 }] }) // insert version
      .mockResolvedValueOnce({ rows: [] }) // link exec
      .mockResolvedValueOnce({ rows: [] }) // update report
      .mockResolvedValueOnce({ rows: [] }); // COMMIT

    const versionId = await createReportVersion({
      reportId: 55,
      projectId: 7,
      authorId: "2",
      title: "Sprint report v3",
      summary: "Updated",
      issues: "",
      observations: "",
      recommendation: "",
      environmentName: "staging",
      buildVersion: "1.0.1",
      testingDate: null,
      sourceScope: "MANUAL",
      manualExecutionIds: [101],
      runIds: [],
      submit: true,
    });

    expect(versionId).toBe(901);
    const versionInsertCall = mocks.query.mock.calls.find((c: unknown[]) => String(c[0]).includes("INSERT INTO test_report_versions"));
    expect(versionInsertCall?.[1]?.[1]).toBe(3); // next version number
    expect(versionInsertCall?.[1]?.[0]).toBe(55); // same report id

    const updatesToVersions = mocks.query.mock.calls.filter((c: unknown[]) => String(c[0]).toUpperCase().includes("UPDATE TEST_REPORT_VERSIONS"));
    expect(updatesToVersions).toHaveLength(0);
  });
});
