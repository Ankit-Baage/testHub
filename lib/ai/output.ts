import {
  aiPriorities,
  aiTestTypes,
  type AiDraftSuggestion,
  type AiPriority,
  type AiTestType,
  type VerifiedCaseStep,
} from "./types";

const DRAFT_KEYS = new Set([
  "title",
  "description",
  "preconditions",
  "expectedResult",
  "priority",
  "severity",
  "testType",
  "steps",
]);
const STEP_KEYS = new Set(["action", "expectedResult"]);

function assertKeys(value: Record<string, unknown>, allowed: Set<string>, label: string) {
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) throw new Error(`${label} contains an unexpected field: ${key}`);
  }
}

function text(value: unknown, name: string, max: number, required: boolean): string {
  const result = String(value ?? "").trim();
  if (!result && required) throw new Error(`${name} is required.`);
  if (result.length > max) throw new Error(`${name} is too long.`);
  return result;
}

function priority(value: unknown, fallback: AiPriority = "MEDIUM"): AiPriority {
  const raw = String(value ?? "").trim().toUpperCase();
  if (!raw) return fallback;
  if (!aiPriorities.includes(raw as AiPriority)) throw new Error("priority is not allowed.");
  return raw as AiPriority;
}

function testType(value: unknown): AiTestType {
  const raw = String(value ?? "").trim().toUpperCase() || "MANUAL";
  if (!aiTestTypes.includes(raw as AiTestType)) throw new Error("testType is not allowed.");
  return raw as AiTestType;
}

function steps(value: unknown): VerifiedCaseStep[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > 10) {
    throw new Error("steps must contain between 1 and 10 entries.");
  }
  return value.map((raw, index) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw new Error(`step ${index + 1} is invalid.`);
    }
    const item = raw as Record<string, unknown>;
    assertKeys(item, STEP_KEYS, `step ${index + 1}`);
    return {
      action: text(item.action, `step ${index + 1} action`, 2000, true),
      expectedResult: text(item.expectedResult, `step ${index + 1} expected result`, 2000, false),
    };
  });
}

function extractJson(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  try {
    return JSON.parse(fenced);
  } catch {
    const start = fenced.indexOf("{");
    const end = fenced.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(fenced.slice(start, end + 1));
    throw new Error("Local AI did not return JSON.");
  }
}

/** Strict allowlisted parser for untrusted local-model output. */
export function parseAiOutput(raw: string, maxDrafts: number): AiDraftSuggestion[] {
  const output = extractJson(raw);
  if (!output || typeof output !== "object" || Array.isArray(output)) {
    throw new Error("Local AI output must be a JSON object.");
  }
  const top = output as Record<string, unknown>;
  assertKeys(top, new Set(["drafts"]), "Local AI output");
  if (!Array.isArray(top.drafts) || top.drafts.length < 1 || top.drafts.length > maxDrafts) {
    throw new Error(`Local AI must return between 1 and ${maxDrafts} drafts.`);
  }

  return top.drafts.map((rawDraft, index) => {
    if (!rawDraft || typeof rawDraft !== "object" || Array.isArray(rawDraft)) {
      throw new Error(`Draft ${index + 1} is invalid.`);
    }
    const draft = rawDraft as Record<string, unknown>;
    assertKeys(draft, DRAFT_KEYS, `Draft ${index + 1}`);
    return {
      title: text(draft.title, `Draft ${index + 1} title`, 200, true),
      description: text(draft.description, `Draft ${index + 1} description`, 5000, false),
      preconditions: text(draft.preconditions, `Draft ${index + 1} preconditions`, 5000, false),
      expectedResult: text(draft.expectedResult, `Draft ${index + 1} expected result`, 5000, false),
      priority: priority(draft.priority),
      severity: priority(draft.severity),
      testType: testType(draft.testType),
      steps: steps(draft.steps),
    };
  });
}
