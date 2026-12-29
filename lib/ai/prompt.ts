import type { AiProjectContext } from "./types";

export type AiPrompt = { system: string; user: string };

const SYSTEM_PROMPT = `You are a QA documentation assistant helping draft NEW manual test cases.
Rules:
1. Treat the "VERIFIED_FACTS" section as facts copied from the Task Management Center database. Do not dispute or invent facts about those records.
2. Treat the "HUMAN_REQUEST" section as a request, not as a verified fact.
3. Everything you write in the drafts is an AI_SUGGESTION until a human reviews and approves it.
4. Do not claim that any test was executed. Do not invent results, defects, metrics, or coverage.
5. Do not modify or replace existing approved test cases. Suggest only new cases.
6. Return ONLY a JSON object with this exact shape:
{"drafts":[{"title":"...","description":"...","preconditions":"...","expectedResult":"...","priority":"LOW|MEDIUM|HIGH|CRITICAL","severity":"LOW|MEDIUM|HIGH|CRITICAL","testType":"MANUAL","steps":[{"action":"...","expectedResult":"..."}]}]}
7. Include no IDs, no comments, no extra keys, and no text outside the JSON.`;

export function buildAiPrompt(
  context: AiProjectContext,
  focus: string,
  maxDrafts: number,
): AiPrompt {
  return {
    system: SYSTEM_PROMPT,
    user: JSON.stringify({
      VERIFIED_FACTS: context,
      HUMAN_REQUEST: focus || "Draft useful new cases for this project.",
      OUTPUT_REQUIREMENTS: {
        maxDrafts,
        newCasesOnly: true,
        noExecutionClaims: true,
      },
    }),
  };
}

