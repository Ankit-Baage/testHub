import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getApiSessionUser: vi.fn(),
  listRunsForUser: vi.fn(),
  getRunById: vi.fn(),
  getRunByIdAdmin: vi.fn(),
  createRun: vi.fn(),
  requestRunCancel: vi.fn(),
  enqueueRun: vi.fn(),
  getAllowedRunCommands: vi.fn(),
  recordActivity: vi.fn(),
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

vi.mock("../../lib/data/runs", () => ({
  listRunsForUser: mocks.listRunsForUser,
  getRunById: mocks.getRunById,
  getRunByIdAdmin: mocks.getRunByIdAdmin,
  createRun: mocks.createRun,
  requestRunCancel: mocks.requestRunCancel,
}));
vi.mock("../../lib/queue/runs", () => ({
  enqueueRun: mocks.enqueueRun,
  getAllowedRunCommands: mocks.getAllowedRunCommands,
}));
vi.mock("../../lib/data/activity", () => ({ recordActivity: mocks.recordActivity }));
vi.mock("../../lib/db", () => ({ pool: { query: vi.fn(async () => ({ rowCount: 1, rows: [{ id: 1 }] })) } }));

import { GET as getRuns, POST as postRun } from "../../app/api/runs/route";
import { GET as getRun } from "../../app/api/runs/[id]/route";
import { POST as cancelRun } from "../../app/api/runs/[id]/cancel/route";

function ctx(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe("run API authorization", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rejects anonymous access", async () => {
    mocks.getApiSessionUser.mockResolvedValue(null);
    const res = await getRuns(new Request("http://local/api/runs"));
    expect(res.status).toBe(401);
  });

  it("blocks tester from creating a run", async () => {
    mocks.getApiSessionUser.mockResolvedValue({ id: "2", email: "t@example.com", role: "tester" });
    const res = await postRun(new Request("http://local/api/runs", { method: "POST", body: JSON.stringify({}) }));
    expect(res.status).toBe(403);
    expect(mocks.createRun).not.toHaveBeenCalled();
  });

  it("blocks tester from cancelling a run", async () => {
    mocks.getApiSessionUser.mockResolvedValue({ id: "2", email: "t@example.com", role: "tester" });
    const res = await cancelRun(new Request("http://local/api/runs/1/cancel", { method: "POST" }), ctx("1"));
    expect(res.status).toBe(403);
  });

  it("does not expose an unassigned run to a tester", async () => {
    mocks.getApiSessionUser.mockResolvedValue({ id: "2", email: "t@example.com", role: "tester" });
    mocks.getRunById.mockResolvedValue(null);
    const res = await getRun(new Request("http://local/api/runs/77"), ctx("77"));
    expect(res.status).toBe(404);
  });

  it("allows admin to create a run only for an allowlisted command", async () => {
    mocks.getApiSessionUser.mockResolvedValue({ id: "1", email: "admin@example.com", role: "admin" });
    mocks.getAllowedRunCommands.mockReturnValue([{ label: "Node version smoke", command: "node --version", workingDirectory: "." }]);
    mocks.createRun.mockResolvedValue(123);
    mocks.enqueueRun.mockResolvedValue(undefined);

    const res = await postRun(new Request("http://local/api/runs", {
      method: "POST",
      body: JSON.stringify({ projectId: 1, name: "Smoke", commandLabel: "Node version smoke", environmentName: "local" }),
    }));
    expect(res.status).toBe(201);
    expect(mocks.createRun).toHaveBeenCalled();
    expect(mocks.enqueueRun).toHaveBeenCalledWith(123);
  });
});
