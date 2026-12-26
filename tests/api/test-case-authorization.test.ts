import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getApiSessionUser: vi.fn(),
  getTestCaseById: vi.fn(),
  getTestSteps: vi.fn(),
  listTestCasesForUser: vi.fn(),
  createTestCase: vi.fn(),
  updateTestCase: vi.fn(),
  canAccessModule: vi.fn(),
  listManualExecutionsForCase: vi.fn(),
  createManualExecution: vi.fn(),
  getManualExecutionById: vi.fn(),
  getManualExecutionArtifacts: vi.fn(),
  canAccessManualExecutionArtifact: vi.fn(),
  getArtifactById: vi.fn(),
  resolveArtifactAbsolutePath: vi.fn(),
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
vi.mock("../../lib/data/test-cases", () => ({
  getTestCaseById: mocks.getTestCaseById,
  getTestSteps: mocks.getTestSteps,
  listTestCasesForUser: mocks.listTestCasesForUser,
  createTestCase: mocks.createTestCase,
  updateTestCase: mocks.updateTestCase,
}));
vi.mock("../../lib/data/access", () => ({ canAccessModule: mocks.canAccessModule }));
vi.mock("../../lib/data/manual-executions", () => ({
  listManualExecutionsForCase: mocks.listManualExecutionsForCase,
  createManualExecution: mocks.createManualExecution,
  getManualExecutionById: mocks.getManualExecutionById,
  getManualExecutionArtifacts: mocks.getManualExecutionArtifacts,
  canAccessManualExecutionArtifact: mocks.canAccessManualExecutionArtifact,
}));
vi.mock("../../lib/data/artifacts", () => ({
  getArtifactById: mocks.getArtifactById,
  resolveArtifactAbsolutePath: mocks.resolveArtifactAbsolutePath,
}));
vi.mock("../../lib/data/activity", () => ({ recordActivity: mocks.recordActivity }));
vi.mock("../../lib/db", () => ({ pool: { query: vi.fn(async () => ({ rowCount: 1, rows: [{ id: 1 }] })) } }));

import { GET as getCase, PATCH as patchCase } from "../../app/api/test-cases/[id]/route";
import { GET as getCaseExecutions, POST as postCaseExecution } from "../../app/api/test-cases/[id]/executions/route";
import { GET as getManualExecution } from "../../app/api/executions/manual/[id]/route";
import { GET as getArtifact } from "../../app/api/artifacts/[id]/route";

function ctx(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe("test case/execution API authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects anonymous access to case and execution endpoints", async () => {
    mocks.getApiSessionUser.mockResolvedValue(null);

    const caseRes = await getCase(new Request("http://local/api/test-cases/1"), ctx("1"));
    const execRes = await getCaseExecutions(new Request("http://local/api/test-cases/1/executions"), ctx("1"));
    const manualRes = await getManualExecution(new Request("http://local/api/executions/manual/1"), ctx("1"));
    const artifactRes = await getArtifact(new Request("http://local/api/artifacts/1"), ctx("1"));

    expect(caseRes.status).toBe(401);
    expect(execRes.status).toBe(401);
    expect(manualRes.status).toBe(401);
    expect(artifactRes.status).toBe(401);
  });

  it("does not expose an unassigned case to a tester", async () => {
    mocks.getApiSessionUser.mockResolvedValue({ id: "2", email: "t@example.com", role: "tester" });
    mocks.getTestCaseById.mockResolvedValue(null);

    const res = await getCase(new Request("http://local/api/test-cases/99"), ctx("99"));
    expect(res.status).toBe(404);
  });

  it("blocks a tester from creating an execution for an unassigned case", async () => {
    mocks.getApiSessionUser.mockResolvedValue({ id: "2", email: "t@example.com", role: "tester" });
    mocks.getTestCaseById.mockResolvedValue(null);

    const res = await postCaseExecution(
      new Request("http://local/api/test-cases/99/executions", {
        method: "POST",
        body: JSON.stringify({ status: "PASS", actualResult: "ok", isFinal: true }),
      }),
      ctx("99"),
    );
    expect(res.status).toBe(404);
    expect(mocks.createManualExecution).not.toHaveBeenCalled();
  });

  it("blocks cross-user manual execution access", async () => {
    mocks.getApiSessionUser.mockResolvedValue({ id: "2", email: "t@example.com", role: "tester" });
    mocks.getManualExecutionById.mockResolvedValue(null);

    const res = await getManualExecution(new Request("http://local/api/executions/manual/77"), ctx("77"));
    expect(res.status).toBe(404);
  });

  it("blocks artifact download when execution is not accessible", async () => {
    mocks.getApiSessionUser.mockResolvedValue({ id: "2", email: "t@example.com", role: "tester" });
    mocks.canAccessManualExecutionArtifact.mockResolvedValue(false);

    const res = await getArtifact(new Request("http://local/api/artifacts/5"), ctx("5"));
    expect(res.status).toBe(404);
    expect(mocks.getArtifactById).not.toHaveBeenCalled();
  });

  it("allows admin to read a case and scoped data is used", async () => {
    mocks.getApiSessionUser.mockResolvedValue({ id: "1", email: "admin@example.com", role: "admin" });
    mocks.getTestCaseById.mockResolvedValue({ id: 10, projectId: 3, moduleId: 4, title: "Case" });
    mocks.getTestSteps.mockResolvedValue([]);

    const res = await getCase(new Request("http://local/api/test-cases/10"), ctx("10"));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.testCase.id).toBe(10);
  });

  it("blocks case patch when the target case is not visible", async () => {
    mocks.getApiSessionUser.mockResolvedValue({ id: "2", email: "t@example.com", role: "tester" });
    mocks.getTestCaseById.mockResolvedValue(null);

    const res = await patchCase(
      new Request("http://local/api/test-cases/10", { method: "PATCH", body: JSON.stringify({}) }),
      ctx("10"),
    );
    expect(res.status).toBe(404);
    expect(mocks.updateTestCase).not.toHaveBeenCalled();
  });
});
