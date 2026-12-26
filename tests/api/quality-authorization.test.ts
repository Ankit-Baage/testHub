import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getApiSessionUser: vi.fn(),
  getQualityOverview: vi.fn(),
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

vi.mock("../../lib/data/quality", () => ({
  getQualityOverview: mocks.getQualityOverview,
}));

import { GET as getQuality } from "../../app/api/quality/route";

describe("quality API authorization", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rejects anonymous access", async () => {
    mocks.getApiSessionUser.mockResolvedValue(null);
    const res = await getQuality();
    expect(res.status).toBe(401);
    expect(mocks.getQualityOverview).not.toHaveBeenCalled();
  });

  it("returns scoped quality signals for an authenticated tester", async () => {
    const user = { id: "2", email: "t@example.com", role: "tester" };
    mocks.getApiSessionUser.mockResolvedValue(user);
    mocks.getQualityOverview.mockResolvedValue({ scope: "tester", latestCaseExecutions: [], attentionCaseExecutions: [], attentionRuns: [], reportAttention: [] });

    const res = await getQuality();
    expect(res.status).toBe(200);
    expect(mocks.getQualityOverview).toHaveBeenCalledWith(user);
  });
});
