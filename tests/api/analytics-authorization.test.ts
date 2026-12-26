import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getApiSessionUser: vi.fn(),
  getAnalyticsOverview: vi.fn(),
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

vi.mock("../../lib/data/analytics", () => ({
  getAnalyticsOverview: mocks.getAnalyticsOverview,
}));

import { GET as getAnalytics } from "../../app/api/analytics/route";

describe("analytics API authorization", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rejects anonymous access", async () => {
    mocks.getApiSessionUser.mockResolvedValue(null);
    const res = await getAnalytics();
    expect(res.status).toBe(401);
    expect(mocks.getAnalyticsOverview).not.toHaveBeenCalled();
  });

  it("returns scoped analytics for an authenticated tester", async () => {
    const user = { id: "2", email: "t@example.com", role: "tester" };
    mocks.getApiSessionUser.mockResolvedValue(user);
    mocks.getAnalyticsOverview.mockResolvedValue({ scope: "tester", projects: 1, modules: 2, testCases: 3, manualExecutions: { total: 0, byStatus: [], last30Days: 0 }, runs: { total: 0, byStatus: [], last30Days: 0 }, reports: { total: 0, byStatus: [], last30Days: 0 } });

    const res = await getAnalytics();
    expect(res.status).toBe(200);
    expect(mocks.getAnalyticsOverview).toHaveBeenCalledWith(user);
  });
});
