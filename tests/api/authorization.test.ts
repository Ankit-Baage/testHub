import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getApiSessionUser: vi.fn(),
  getProjectById: vi.fn(),
  listProjectsForUser: vi.fn(),
  getModuleById: vi.fn(),
  canAccessModule: vi.fn(),
  listTesters: vi.fn(),
  listRecentActivity: vi.fn(),
  createProject: vi.fn(),
  getDefaultOrganizationId: vi.fn(),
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
vi.mock("../../lib/data/projects", () => ({
  getProjectById: mocks.getProjectById,
  listProjectsForUser: mocks.listProjectsForUser,
  getModuleById: mocks.getModuleById,
  createProject: mocks.createProject,
  updateProject: vi.fn(),
}));
vi.mock("../../lib/data/access", () => ({ canAccessModule: mocks.canAccessModule }));
vi.mock("../../lib/data/team", () => ({ listTesters: mocks.listTesters, createTester: vi.fn(), getUserById: vi.fn() }));
vi.mock("../../lib/data/activity", () => ({ listRecentActivity: mocks.listRecentActivity, recordActivity: mocks.recordActivity }));
vi.mock("../../lib/data/organization", () => ({ getDefaultOrganizationId: mocks.getDefaultOrganizationId }));
vi.mock("../../lib/db", () => ({ pool: { query: vi.fn() } }));

import { GET as getProjects, POST as postProject } from "../../app/api/projects/route";
import { GET as getProject } from "../../app/api/projects/[id]/route";
import { GET as getModule } from "../../app/api/modules/[id]/route";
import { GET as getTeam } from "../../app/api/team/route";
import { GET as getActivity } from "../../app/api/activity/route";

function ctx(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe("API authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects anonymous API access", async () => {
    mocks.getApiSessionUser.mockResolvedValue(null);

    const res = await getProjects();
    expect(res.status).toBe(401);
  });

  it("returns only scoped projects for the signed-in tester", async () => {
    mocks.getApiSessionUser.mockResolvedValue({ id: "2", email: "t@example.com", role: "tester" });
    mocks.listProjectsForUser.mockResolvedValue([{ id: 10, name: "Assigned" }]);

    const res = await getProjects();
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(mocks.listProjectsForUser).toHaveBeenCalledWith({ id: "2", email: "t@example.com", role: "tester" });
    expect(body.projects).toEqual([{ id: 10, name: "Assigned" }]);
  });

  it("denies direct project access when project is not visible", async () => {
    mocks.getApiSessionUser.mockResolvedValue({ id: "2", email: "t@example.com", role: "tester" });
    mocks.getProjectById.mockResolvedValue(null);

    const res = await getProject(new Request("http://local/api/projects/99"), ctx("99"));
    expect(res.status).toBe(404);
  });

  it("denies direct module access when tester lacks project/module grant", async () => {
    mocks.getApiSessionUser.mockResolvedValue({ id: "2", email: "t@example.com", role: "tester" });
    mocks.getModuleById.mockResolvedValue({ id: 5, projectId: 99, name: "Secret" });
    mocks.canAccessModule.mockResolvedValue(false);

    const res = await getModule(new Request("http://local/api/modules/5"), ctx("5"));
    expect(res.status).toBe(404);
  });

  it("blocks tester from admin endpoints", async () => {
    mocks.getApiSessionUser.mockResolvedValue({ id: "2", email: "t@example.com", role: "tester" });

    const team = await getTeam();
    const activity = await getActivity(new Request("http://local/api/activity"));
    const create = await postProject(new Request("http://local/api/projects", { method: "POST", body: JSON.stringify({}) }));

    expect(team.status).toBe(403);
    expect(activity.status).toBe(403);
    expect(create.status).toBe(403);
  });
});
