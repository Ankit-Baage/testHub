import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getApiSessionUser: vi.fn(),
  canAccessProject: vi.fn(),
  listQualityGatePolicies: vi.fn(),
  evaluateProjectQualityGates: vi.fn(),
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

vi.mock("../../lib/data/quality-gates", () => ({
  listQualityGatePolicies: mocks.listQualityGatePolicies,
  evaluateProjectQualityGates: mocks.evaluateProjectQualityGates,
}));

import { GET as getQualityGates } from "../../app/api/projects/[id]/quality-gates/route";

function ctx(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe("quality gate API authorization", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rejects anonymous access", async () => {
    mocks.getApiSessionUser.mockResolvedValue(null);
    const res = await getQualityGates(new Request("http://local/api/projects/1/quality-gates"), ctx("1"));
    expect(res.status).toBe(401);
  });

  it("returns 404 when project is out of scope", async () => {
    mocks.getApiSessionUser.mockResolvedValue({ id: "2", email: "t@example.com", role: "tester" });
    mocks.canAccessProject.mockResolvedValue(false);
    const res = await getQualityGates(new Request("http://local/api/projects/99/quality-gates"), ctx("99"));
    expect(res.status).toBe(404);
    expect(mocks.listQualityGatePolicies).not.toHaveBeenCalled();
  });

  it("returns evaluations for an authorized user", async () => {
    const user = { id: "2", email: "t@example.com", role: "tester" };
    mocks.getApiSessionUser.mockResolvedValue(user);
    mocks.canAccessProject.mockResolvedValue(true);
    mocks.listQualityGatePolicies.mockResolvedValue([{ id: 1, name: "No failures" }]);
    mocks.evaluateProjectQualityGates.mockResolvedValue([{ policyId: 1, status: "PASS" }]);

    const res = await getQualityGates(new Request("http://local/api/projects/5/quality-gates"), ctx("5"));
    expect(res.status).toBe(200);
    expect(mocks.canAccessProject).toHaveBeenCalledWith(user, 5);
    expect(mocks.evaluateProjectQualityGates).toHaveBeenCalledWith(5);
  });
});
