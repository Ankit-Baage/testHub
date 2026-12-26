import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  class AiAccessError extends Error {}
  return {
    getApiSessionUser: vi.fn(),
    canAccessProject: vi.fn(),
    listAiDraftsForUser: vi.fn(),
    getAiDraftByIdForUser: vi.fn(),
    listAiDraftEventsForUser: vi.fn(),
    approveAiDraft: vi.fn(),
    rejectAiDraft: vi.fn(),
    generateDraftsForUser: vi.fn(),
    revalidatePath: vi.fn(),
    AiAccessError,
  };
});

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
vi.mock("../../lib/data/ai-drafts", () => ({
  listAiDraftsForUser: mocks.listAiDraftsForUser,
  getAiDraftByIdForUser: mocks.getAiDraftByIdForUser,
  listAiDraftEventsForUser: mocks.listAiDraftEventsForUser,
  approveAiDraft: mocks.approveAiDraft,
  rejectAiDraft: mocks.rejectAiDraft,
}));
vi.mock("../../lib/ai/service", () => ({
  generateDraftsForUser: mocks.generateDraftsForUser,
  AiAccessError: mocks.AiAccessError,
}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));

import { GET as listDrafts, POST as generateDrafts } from "../../app/api/ai/drafts/route";
import { GET as getDraft } from "../../app/api/ai/drafts/[id]/route";
import { POST as approveDraft } from "../../app/api/ai/drafts/[id]/approve/route";
import { POST as rejectDraft } from "../../app/api/ai/drafts/[id]/reject/route";

const params = (id: string) => ({ params: Promise.resolve({ id }) });

describe("AI drafts API authorization", () => {
  const tester = { id: "2", email: "t@example.com", role: "tester" };
  const admin = { id: "1", email: "admin@example.com", role: "admin" };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listAiDraftsForUser.mockResolvedValue([]);
    mocks.getAiDraftByIdForUser.mockResolvedValue({ id: 5, projectId: 10 });
    mocks.listAiDraftEventsForUser.mockResolvedValue([]);
    mocks.approveAiDraft.mockResolvedValue({ ok: true, caseId: 55 });
    mocks.rejectAiDraft.mockResolvedValue(true);
  });

  it("requires authentication for reads and generation", async () => {
    mocks.getApiSessionUser.mockResolvedValue(null);
    expect((await listDrafts(new Request("http://local/api/ai/drafts"))).status).toBe(401);
    expect((await generateDrafts(new Request("http://local/api/ai/drafts", {
      method: "POST", body: "{}",
    }))).status).toBe(401);
    expect(mocks.listAiDraftsForUser).not.toHaveBeenCalled();
    expect(mocks.generateDraftsForUser).not.toHaveBeenCalled();
  });

  it("ignores an out-of-scope project filter", async () => {
    mocks.getApiSessionUser.mockResolvedValue(tester);
    mocks.canAccessProject.mockResolvedValue(false);

    const res = await listDrafts(new Request("http://local/api/ai/drafts?projectId=99"));

    expect(res.status).toBe(200);
    expect(mocks.canAccessProject).toHaveBeenCalledWith(tester, 99);
    expect(mocks.listAiDraftsForUser).toHaveBeenCalledWith(tester, { projectId: undefined, status: undefined });
  });

  it("returns 403 when generation targets an inaccessible project", async () => {
    mocks.getApiSessionUser.mockResolvedValue(tester);
    mocks.generateDraftsForUser.mockRejectedValueOnce(new mocks.AiAccessError("No access."));

    const res = await generateDrafts(new Request("http://local/api/ai/drafts", {
      method: "POST",
      body: JSON.stringify({ projectId: 99 }),
    }));

    expect(res.status).toBe(403);
  });

  it("blocks testers from approving or rejecting drafts", async () => {
    mocks.getApiSessionUser.mockResolvedValue(tester);
    expect((await approveDraft(new Request("http://local/api/ai/drafts/5/approve", { method: "POST" }), params("5"))).status).toBe(403);
    expect((await rejectDraft(new Request("http://local/api/ai/drafts/5/reject", {
      method: "POST", body: "{}",
    }), params("5"))).status).toBe(403);
    expect(mocks.approveAiDraft).not.toHaveBeenCalled();
    expect(mocks.rejectAiDraft).not.toHaveBeenCalled();
  });

  it("lets an admin approve a draft into a new case", async () => {
    mocks.getApiSessionUser.mockResolvedValue(admin);

    const res = await approveDraft(new Request("http://local/api/ai/drafts/5/approve", { method: "POST" }), params("5"));

    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toEqual({ caseId: 55 });
    expect(mocks.approveAiDraft).toHaveBeenCalledWith(5, admin.id);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/test-cases/55");
  });

  it("lets an admin reject a draft", async () => {
    mocks.getApiSessionUser.mockResolvedValue(admin);

    const res = await rejectDraft(new Request("http://local/api/ai/drafts/5/reject", {
      method: "POST",
      body: JSON.stringify({ note: "Not relevant" }),
    }), params("5"));

    expect(res.status).toBe(200);
    expect(mocks.rejectAiDraft).toHaveBeenCalledWith(5, admin.id, "Not relevant");
  });

  it("returns 404 for a draft outside the caller's scope", async () => {
    mocks.getApiSessionUser.mockResolvedValue(tester);
    mocks.getAiDraftByIdForUser.mockResolvedValue(null);

    const res = await getDraft(new Request("http://local/api/ai/drafts/5"), params("5"));

    expect(res.status).toBe(404);
    expect(mocks.listAiDraftEventsForUser).not.toHaveBeenCalled();
  });
});
