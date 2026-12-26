import { describe, expect, it } from "vitest";

import { parseAiOutput } from "../../lib/ai/output";
import { buildAiPrompt } from "../../lib/ai/prompt";
import type { AiProjectContext } from "../../lib/ai/types";

const validDraft = {
  title: "Checkout rejects an expired coupon",
  description: "Verify coupon handling.",
  preconditions: "A cart has one item.",
  expectedResult: "Checkout is blocked with a clear message.",
  priority: "HIGH",
  severity: "MEDIUM",
  testType: "MANUAL",
  steps: [{ action: "Apply expired coupon", expectedResult: "Coupon is rejected" }],
};

const context: AiProjectContext = {
  generatedAt: "2026-12-19T00:00:00.000Z",
  project: { id: 1, name: "Store", code: "STORE", description: "Real project" },
  modules: [{ id: 2, name: "Checkout", code: "CO", description: "Real module" }],
  existingCases: [],
  truncated: false,
};

describe("AI output and prompt safety", () => {
  it("parses allowlisted JSON, including fenced output", () => {
    const raw = `Here you go:\n\`\`\`json\n${JSON.stringify({ drafts: [validDraft] })}\n\`\`\``;
    expect(parseAiOutput(raw, 2)).toEqual([validDraft]);
  });

  it("applies safe defaults for optional model fields", () => {
    const minimal = {
      title: "Minimal draft",
      steps: [{ action: "Do something" }],
    };
    const [draft] = parseAiOutput(JSON.stringify({ drafts: [minimal] }), 1);
    expect(draft).toMatchObject({
      description: "",
      preconditions: "",
      expectedResult: "",
      priority: "MEDIUM",
      severity: "MEDIUM",
      testType: "MANUAL",
    });
  });

  it("rejects unknown fields, ids, bad enums and oversized batches", () => {
    expect(() => parseAiOutput(JSON.stringify({ drafts: [{ ...validDraft, caseId: 9 }] }), 2)).toThrow(/unexpected field/);
    expect(() => parseAiOutput(JSON.stringify({ drafts: [{ ...validDraft, priority: "URGENT" }] }), 2)).toThrow(/priority/);
    expect(() => parseAiOutput(JSON.stringify({ drafts: [validDraft, validDraft, validDraft] }), 2)).toThrow(/between 1 and 2/);
    expect(() => parseAiOutput(JSON.stringify({ notes: "ignore this", drafts: [validDraft] }), 2)).toThrow(/unexpected field/);
    expect(() => parseAiOutput(JSON.stringify({ drafts: [{ ...validDraft, steps: [] }] }), 2)).toThrow(/steps/);
  });

  it("labels database facts separately from the human request", () => {
    const prompt = buildAiPrompt(context, "focus text", 2);
    const user = JSON.parse(prompt.user);
    expect(user.VERIFIED_FACTS).toEqual(context);
    expect(user.HUMAN_REQUEST).toBe("focus text");
    expect(prompt.system).toContain("AI_SUGGESTION");
    expect(prompt.system).toContain("Do not claim that any test was executed");
    expect(prompt.system).toContain("Do not modify or replace existing approved test cases");
  });
});
