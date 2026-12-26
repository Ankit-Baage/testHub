import { describe, expect, it } from "vitest";

import { readAiConfig } from "../../lib/ai/config";

const base = {
  TESTHUB_AI_BASE_URL: "http://localhost:11434",
  TESTHUB_AI_MODEL: "llama3.2",
};

describe("local AI configuration", () => {
  it("requires a loopback base URL and a model", () => {
    expect(readAiConfig({})).toBeNull();
    expect(readAiConfig({ TESTHUB_AI_MODEL: "llama3.2" })).toBeNull();
    expect(readAiConfig({ TESTHUB_AI_BASE_URL: "http://localhost:11434" })).toBeNull();
  });

  it("rejects remote, non-http, credentialed and path-bearing endpoints", () => {
    expect(readAiConfig({ ...base, TESTHUB_AI_BASE_URL: "https://api.example.com" })).toBeNull();
    expect(readAiConfig({ ...base, TESTHUB_AI_BASE_URL: "http://192.168.1.50:11434" })).toBeNull();
    expect(readAiConfig({ ...base, TESTHUB_AI_BASE_URL: "https://localhost:11434" })).toBeNull();
    expect(readAiConfig({ ...base, TESTHUB_AI_BASE_URL: "http://user:pass@localhost:11434" })).toBeNull();
    expect(readAiConfig({ ...base, TESTHUB_AI_BASE_URL: "http://localhost:11434/v1" })).toBeNull();
  });

  it("accepts supported local providers and clamps the timeout", () => {
    expect(readAiConfig(base)).toEqual({
      provider: "ollama",
      baseUrl: "http://localhost:11434",
      model: "llama3.2",
      timeoutMs: 30000,
    });
    expect(readAiConfig({ ...base, TESTHUB_AI_PROVIDER: "openai-compatible", TESTHUB_AI_TIMEOUT_MS: "999999" }))
      .toMatchObject({ provider: "openai-compatible", timeoutMs: 120000 });
    expect(readAiConfig({ ...base, TESTHUB_AI_BASE_URL: "http://127.0.0.1:1234/" }))
      .toMatchObject({ baseUrl: "http://127.0.0.1:1234" });
  });
});
