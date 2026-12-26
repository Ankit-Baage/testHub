import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  canAccessProject: vi.fn(),
  createAiDrafts: vi.fn(),
  requestAiSuggestions: vi.fn(),
  buildAiProjectContext: vi.fn(),
  contextDigest: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("../../lib/data/access", () => ({ canAccessProject: mocks.canAccessProject }));
vi.mock("../../lib/data/ai-drafts", () => ({ createAiDrafts: mocks.createAiDrafts }));
vi.mock("../../lib/ai/client", () => ({ requestAiSuggestions: mocks.requestAiSuggestions }));
vi.mock("../../lib/ai/context", () => ({
  buildAiProjectContext: mocks.buildAiProjectContext,
  contextDigest: mocks.contextDigest,
}));

import { AiAccessError, generateDraftsForUser } from "../../lib/ai/service";
import type { AiProjectContext } from "../../lib/ai/types";

const context: AiProjectContext = {
  generatedAt: "2026-12-19T00:00:00.000Z",
  project: { id: 1, name: "Store", code: "STORE", description: "" },
  modules: [{ id: 2, name: "Checkout", code: "CO", description: "" }],
  existingCases: [],
  truncated: false,
};

const suggestion = {
  title: "Draft",
  description: "",
  preconditions: "",
  expectedResult: "",
  priority: "MEDIUM" as const,
  severity: "MEDIUM" as const,
  testType: "MANUAL" as const,
  steps: [{ action: "Step", expectedResult: "Result" }],
};

describe("AI draft generation service", () => {
  const user = { id: "1", role: "tester" };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.canAccessProject.mockResolvedValue(true);
    mocks.buildAiProjectContext.mockResolvedValue(context);
    mocks.contextDigest.mockReturnValue("ctx-digest");
    mocks.requestAiSuggestions.mockResolvedValue({
      suggestions: [suggestion],
      model: "llama3.2",
      promptDigest: "prompt-digest",
    });
    mocks.createAiDrafts.mockResolvedValue([11]);
  });

  it("stores drafts with the verified snapshot and never calls a queue", async () => {
    const ids = await generateDraftsForUser(user, { projectId: 1, focus: "focus", maxDrafts: 1 });

    expect(ids).toEqual([11]);
    expect(mocks.buildAiProjectContext).toHaveBeenCalledWith(1);
    expect(mocks.createAiDrafts).toHaveBeenCalledWith(expect.objectContaining({
      projectId: 1,
      moduleId: 2,
      focus: "focus",
      model: "llama3.2",
      promptDigest: "ctx-digest:prompt-digest",
      createdBy: "1",
    }));
  });

  it("blocks generation for an out-of-scope project before any AI call", async () => {
    mocks.canAccessProject.mockResolvedValue(false);

    await expect(generateDraftsForUser(user, { projectId: 99 })).rejects.toBeInstanceOf(AiAccessError);
    expect(mocks.buildAiProjectContext).not.toHaveBeenCalled();
    expect(mocks.requestAiSuggestions).not.toHaveBeenCalled();
    expect(mocks.createAiDrafts).not.toHaveBeenCalled();
  });

  it("requires an active module before generating", async () => {
    mocks.buildAiProjectContext.mockResolvedValue({ ...context, modules: [] });

    await expect(generateDraftsForUser(user, { projectId: 1 })).rejects.toThrow(/active module/);
    expect(mocks.requestAiSuggestions).not.toHaveBeenCalled();
  });

  it("clamps the requested draft count to 1-3", async () => {
    await generateDraftsForUser(user, { projectId: 1, maxDrafts: 99 });
    expect(mocks.requestAiSuggestions).toHaveBeenCalledWith(expect.objectContaining({ maxDrafts: 3 }));
  });
});
