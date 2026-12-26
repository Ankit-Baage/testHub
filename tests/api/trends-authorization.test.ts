import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getApiSessionUser: vi.fn(),
  canAccessProject: vi.fn(),
  getTrendsOverview: vi.fn(),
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

vi.mock("../../lib/data/access", () => ({
  canAccessProject: mocks.canAccessProject,
}));

vi.mock("../../lib/data/trends", () => ({
  parseTrendRange: (value: unknown) => {
    const n = Number(value);
    return [7, 30, 90].includes(n) ? n : 30;
  },
  getTrendsOverview: mocks.getTrendsOverview,
}));

import { GET as getTrends } from "../../app/api/trends/route";

describe("trends API authorization", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rejects anonymous access", async () => {
    mocks.getApiSessionUser.mockResolvedValue(null);
    const res = await getTrends(new Request("http://local/api/trends"));
    expect(res.status).toBe(401);
    expect(mocks.getTrendsOverview).not.toHaveBeenCalled();
  });

  it("passes the authenticated user and parsed range to the scoped data layer", async () => {
    const user = { id: "2", email: "t@example.com", role: "tester" };
    mocks.getApiSessionUser.mockResolvedValue(user);
    mocks.getTrendsOverview.mockResolvedValue({ scope: "tester", days: 7, series: [] });

    const res = await getTrends(new Request("http://local/api/trends?days=7"));
    expect(res.status).toBe(200);
    expect(mocks.getTrendsOverview).toHaveBeenCalledWith(user, { days: 7, projectId: null });
  });

  it("does not apply an out-of-scope project filter", async () => {
    const user = { id: "2", email: "t@example.com", role: "tester" };
    mocks.getApiSessionUser.mockResolvedValue(user);
    mocks.canAccessProject.mockResolvedValue(false);
    mocks.getTrendsOverview.mockResolvedValue({ scope: "tester", days: 30, series: [] });

    const res = await getTrends(new Request("http://local/api/trends?projectId=99"));
    expect(res.status).toBe(200);
    expect(mocks.canAccessProject).toHaveBeenCalledWith(user, 99);
    expect(mocks.getTrendsOverview).toHaveBeenCalledWith(user, { days: 30, projectId: null });
  });
});
