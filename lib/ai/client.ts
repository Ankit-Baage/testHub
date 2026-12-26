import "server-only";

import { createHash } from "node:crypto";
import { readAiConfig } from "./config";
import { parseAiOutput } from "./output";
import { buildAiPrompt } from "./prompt";
import type { AiProjectContext, AiDraftSuggestion } from "./types";

export type AiGenerationResult = {
  suggestions: AiDraftSuggestion[];
  model: string;
  promptDigest: string;
};

function endpointFor(provider: "ollama" | "openai-compatible", baseUrl: string): string {
  return provider === "ollama"
    ? `${baseUrl}/api/generate`
    : `${baseUrl}/v1/chat/completions`;
}

function requestBody(
  provider: "ollama" | "openai-compatible",
  model: string,
  system: string,
  user: string,
): Record<string, unknown> {
  if (provider === "ollama") {
    return {
      model,
      prompt: `${system}\n\n${user}`,
      stream: false,
      format: "json",
      options: { temperature: 0 },
    };
  }
  return {
    model,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    temperature: 0,
    response_format: { type: "json_object" },
  };
}

function extractText(provider: "ollama" | "openai-compatible", json: unknown): string {
  if (!json || typeof json !== "object") throw new Error("Local AI returned an invalid response.");
  if (provider === "ollama") {
    const response = (json as Record<string, unknown>).response;
    if (typeof response !== "string") throw new Error("Local AI returned no text.");
    return response;
  }
  const choices = (json as Record<string, unknown>).choices;
  const first = Array.isArray(choices) ? choices[0] : null;
  const content = first && typeof first === "object"
    ? (first as Record<string, unknown>).message
    : null;
  const text = content && typeof content === "object"
    ? (content as Record<string, unknown>).content
    : null;
  if (typeof text !== "string") throw new Error("Local AI returned no text.");
  return text;
}

/** Calls only a locally configured model endpoint. Never sends project data elsewhere. */
export async function requestAiSuggestions(input: {
  context: AiProjectContext;
  focus: string;
  maxDrafts: number;
}): Promise<AiGenerationResult> {
  const config = readAiConfig();
  if (!config) {
    throw new Error("Local AI is not configured. Set TESTHUB_AI_BASE_URL to a loopback endpoint and TESTHUB_AI_MODEL.");
  }

  const prompt = buildAiPrompt(input.context, input.focus, input.maxDrafts);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);
  try {
    const response = await fetch(endpointFor(config.provider, config.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(requestBody(config.provider, config.model, prompt.system, prompt.user)),
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`Local AI request failed (${response.status}).`);
    const json: unknown = await response.json();
    const suggestions = parseAiOutput(extractText(config.provider, json), input.maxDrafts);
    return {
      suggestions,
      model: config.model,
      promptDigest: createHash("sha256")
        .update(JSON.stringify({ provider: config.provider, prompt }))
        .digest("hex"),
    };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("Local AI request timed out.");
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
