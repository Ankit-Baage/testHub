import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("../../lib/db", () => ({
  pool: { query: mocks.query },
}));

import {
  getScheduleByIdForUser,
  listSchedulesForUser,
  parseScheduleIntervalMinutes,
} from "../../lib/data/schedules";

const scheduleRow = {
  id: 5,
  project_id: 10,
  project_name: "Project Alpha",
  name: "Nightly smoke",
  command_label: "Node version smoke",
  environment_name: "local",
  interval_minutes: 60,
  is_enabled: true,
  next_run_at: new Date("2026-12-19T12:00:00.000Z"),
  last_run_at: null,
  last_run_id: null,
  last_error: "",
  created_by: "1",
  created_at: new Date("2026-12-19T10:00:00.000Z"),
  updated_at: new Date("2026-12-19T10:00:00.000Z"),
};

describe("schedule data layer", () => {
  beforeEach(() => vi.clearAllMocks());

  it("accepts only the configured intervals", () => {
    expect(parseScheduleIntervalMinutes("60")).toBe(60);
    expect(parseScheduleIntervalMinutes(1440)).toBe(1440);
    expect(parseScheduleIntervalMinutes(45)).toBeNull();
    expect(parseScheduleIntervalMinutes("abc")).toBeNull();
  });

  it("scopes tester reads to assigned projects and hides stored commands", async () => {
    mocks.query.mockResolvedValueOnce({ rows: [scheduleRow] });

    const result = await listSchedulesForUser({ id: "2", role: "tester" });

    expect(String(mocks.query.mock.calls[0][0])).toContain("project_assignments");
    expect(String(mocks.query.mock.calls[0][0])).toContain("test_assignments");
    expect(mocks.query.mock.calls[0][1]).toEqual(["2"]);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ id: 5, projectId: 10, intervalMinutes: 60, isEnabled: true });
    expect(result[0]).not.toHaveProperty("command");
    expect(result[0]).not.toHaveProperty("workingDirectory");
  });

  it("applies an optional project filter for admins", async () => {
    mocks.query.mockResolvedValueOnce({ rows: [] });

    await listSchedulesForUser({ id: "1", role: "admin" }, 10);

    expect(mocks.query.mock.calls[0][1]).toEqual([10]);
    expect(String(mocks.query.mock.calls[0][0])).toContain("s.project_id = $1");
  });

  it("returns only an in-scope single schedule for a tester", async () => {
    mocks.query.mockResolvedValueOnce({ rows: [] });

    const result = await getScheduleByIdForUser({ id: "2", role: "tester" }, 5);

    expect(result).toBeNull();
    expect(mocks.query.mock.calls[0][1]).toEqual([5, "2"]);
    expect(String(mocks.query.mock.calls[0][0])).toContain("s.id = $1");
  });
});
