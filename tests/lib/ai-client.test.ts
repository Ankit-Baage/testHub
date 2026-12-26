import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  readAiConfig: vi.fn(),
  fetch: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("../../lib/ai/config", () => ({ readAiConfig: mocks.readAiConfig }));

import { requestAiSuggestions } from "../../lib/ai/client";
import type { AiProjectContext } from "../../lib/ai/types";

const context: AiProjectContext = {
  generatedAt: "2026-12-19T00:00:00.000Z",
  project: { id: 1, name: "Store", code: "STORE", description: "" },
  modules: [{ id: 2, name: "Checkout", code: "CO", description: "" }],
  existingCases: [],
  truncated: false,
};

const draft = {
  title: "New checkout case",
  steps: [{ action: "Open checkout", expectedResult: "Checkout opens" }],
};

describe("local AI client", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", mocks.fetch);
    mocks.readAiConfig.mockReturnValue({
      provider: "ollama",
      baseUrl: "http://localhost:11434",
      model: "llama3.2",
      timeoutMs: 30000,
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it("uses the local Ollama endpoint and validates returned drafts", async () => {
    mocks.fetch.mockResolvedValue({
      ok: true,
      json: async () => ({ response: JSON.stringify({ drafts: [draft] }) }),
    });

    const result = await requestAiSuggestions({ context, focus: "edge cases", maxDrafts: 1 });

    expect(mocks.fetch.mock.calls[0][0]).toBe("http://localhost:11434/api/generate");
    expect(mocks.fetch.mock.calls[0][1].body).toContain('"format":"json"');
    expect(result).toMatchObject({ model: "llama3.2" });
    expect(result.suggestions[0]).toMatchObject({ title: "New checkout case", priority: "MEDIUM" });
    expect(result.promptDigest).toMatch(/^[a-f0-9]{64}$/);
  });

  it("supports a local OpenAI-compatible endpoint", async () => {
    mocks.readAiConfig.mockReturnValue({
      provider: "openai-compatible",
      baseUrl: "http://127.0.0.1:1234",
      model: "local-model",
      timeoutMs: 30000,
    });
    mocks.fetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify({ drafts: [draft] }) } }],
      }),
    });

    const result = await requestAiSuggestions({ context, focus: "", maxDrafts: 1 });

    expect(mocks.fetch.mock.calls[0][0]).toBe("http://127.0.0.1:1234/v1/chat/completions");
    expect(mocks.fetch.mock.calls[0][1].body).toContain('"response_format"');
    expect(result.suggestions).toHaveLength(1);
  });

  it("fails when no local model is configured", async () => {
    mocks.readAiConfig.mockReturnValue(null);
    await expect(requestAiSuggestions({ context, focus: "", maxDrafts: 1 }))
      .rejects.toThrow(/not configured/);
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it("fails on an unsuccessful local response", async () => {
    mocks.fetch.mockResolvedValue({ ok: false, status: 500 });
    await expect(requestAiSuggestions({ context, focus: "", maxDrafts: 1 }))
      .rejects.toThrow(/failed \(500\)/);
  });
});
