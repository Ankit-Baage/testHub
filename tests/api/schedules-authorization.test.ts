import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getApiSessionUser: vi.fn(),
  canAccessProject: vi.fn(),
  listSchedulesForUser: vi.fn(),
  createSchedule: vi.fn(),
  nextRunAt: vi.fn(),
  parseScheduleIntervalMinutes: vi.fn(),
  getAllowedRunCommands: vi.fn(),
  recordActivity: vi.fn(),
  query: vi.fn(),
}));

vi.mock("../../lib/auth/api", () => {
  function apiError(message: string, status: number) {
    return Response.json({ error: message }, { status });
  }
  return {
    getApiSessionUser: mocks.getApiSessionUser,
    apiError,
    isApiAdmin: (user: { role: string } | null) => !!user && user.role === "admin",
    requireApiUser: async () => {
      const user = await mocks.getApiSessionUser();
      if (!user) return { error: apiError("Authentication required.", 401) };
      return { user };
    },
    requireApiAdmin: async () => {
      const user = await mocks.getApiSessionUser();
      if (!user) return { error: apiError("Authentication required.", 401) };
      if (user.role !== "admin") return { error: apiError("Administrator access required.", 403) };
      return { user };
    },
  };
});

vi.mock("../../lib/data/access", () => ({ canAccessProject: mocks.canAccessProject }));
vi.mock("../../lib/data/schedules", () => ({
  listSchedulesForUser: mocks.listSchedulesForUser,
  createSchedule: mocks.createSchedule,
  nextRunAt: mocks.nextRunAt,
  parseScheduleIntervalMinutes: mocks.parseScheduleIntervalMinutes,
}));
vi.mock("../../lib/queue/runs", () => ({ getAllowedRunCommands: mocks.getAllowedRunCommands }));
vi.mock("../../lib/data/activity", () => ({ recordActivity: mocks.recordActivity }));
vi.mock("../../lib/db", () => ({ pool: { query: mocks.query } }));

import { GET as getSchedules, POST as postSchedule } from "../../app/api/schedules/route";

describe("schedules API authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.query.mockResolvedValue({ rowCount: 1, rows: [{ id: 1 }] });
    mocks.nextRunAt.mockReturnValue(new Date("2026-12-19T12:00:00.000Z"));
    mocks.parseScheduleIntervalMinutes.mockImplementation((value: unknown) => {
      const n = Number(value);
      return [15, 30, 60, 180, 720, 1440].includes(n) ? n : null;
    });
  });

  it("rejects anonymous access", async () => {
    mocks.getApiSessionUser.mockResolvedValue(null);
    const res = await getSchedules(new Request("http://local/api/schedules"));
    expect(res.status).toBe(401);
    expect(mocks.listSchedulesForUser).not.toHaveBeenCalled();
  });

  it("blocks a tester from creating a schedule", async () => {
    mocks.getApiSessionUser.mockResolvedValue({ id: "2", email: "t@example.com", role: "tester" });
    const res = await postSchedule(new Request("http://local/api/schedules", {
      method: "POST",
      body: JSON.stringify({}),
    }));
    expect(res.status).toBe(403);
    expect(mocks.createSchedule).not.toHaveBeenCalled();
  });

  it("does not apply an out-of-scope project filter", async () => {
    const user = { id: "2", email: "t@example.com", role: "tester" };
    mocks.getApiSessionUser.mockResolvedValue(user);
    mocks.canAccessProject.mockResolvedValue(false);
    mocks.listSchedulesForUser.mockResolvedValue([]);

    const res = await getSchedules(new Request("http://local/api/schedules?projectId=99"));
    expect(res.status).toBe(200);
    expect(mocks.canAccessProject).toHaveBeenCalledWith(user, 99);
    expect(mocks.listSchedulesForUser).toHaveBeenCalledWith(user, undefined);
  });

  it("allows an admin to create a schedule only for an allowlisted command", async () => {
    mocks.getApiSessionUser.mockResolvedValue({ id: "1", email: "admin@example.com", role: "admin" });
    mocks.getAllowedRunCommands.mockReturnValue([
      { label: "Node version smoke", command: "node --version", workingDirectory: "." },
    ]);
    mocks.createSchedule.mockResolvedValue(7);

    const res = await postSchedule(new Request("http://local/api/schedules", {
      method: "POST",
      body: JSON.stringify({
        projectId: 1,
        name: "Nightly smoke",
        commandLabel: "Node version smoke",
        environmentName: "local",
        intervalMinutes: 60,
      }),
    }));

    expect(res.status).toBe(201);
    expect(mocks.createSchedule).toHaveBeenCalledWith(expect.objectContaining({
      projectId: 1,
      command: "node --version",
      workingDirectory: ".",
      intervalMinutes: 60,
    }));
    expect(mocks.recordActivity).toHaveBeenCalled();
  });

  it("rejects a command that is not allowlisted", async () => {
    mocks.getApiSessionUser.mockResolvedValue({ id: "1", email: "admin@example.com", role: "admin" });
    mocks.getAllowedRunCommands.mockReturnValue([]);

    const res = await postSchedule(new Request("http://local/api/schedules", {
      method: "POST",
      body: JSON.stringify({
        projectId: 1,
        name: "Nightly smoke",
        commandLabel: "Unknown",
        intervalMinutes: 60,
      }),
    }));

    expect(res.status).toBe(400);
    expect(mocks.createSchedule).not.toHaveBeenCalled();
  });
});
