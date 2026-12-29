import "server-only";

import { createHash } from "node:crypto";
import { pool } from "../db";
import type { AiProjectContext, VerifiedCase, VerifiedCaseStep, VerifiedModule } from "./types";

const MODULE_LIMIT = 50;
const CASE_LIMIT = 25;
const STEP_LIMIT = 5;

function shorten(value: unknown, max: number): string {
  return String(value ?? "").trim().slice(0, max);
}

/**
 * Builds the only project information the model sees. Every field here is read
 * from Task Management Center records at generation time and is stored with the draft as the
 * verified-facts snapshot.
 */
export async function buildAiProjectContext(projectId: number): Promise<AiProjectContext> {
  const [projectResult, moduleResult, caseResult] = await Promise.all([
    pool.query(
      `SELECT id, name, code, description
         FROM projects
        WHERE id = $1 AND is_active = TRUE`,
      [projectId],
    ),
    pool.query(
      `SELECT id, name, code, description
         FROM modules
        WHERE project_id = $1 AND is_active = TRUE
        ORDER BY name ASC, id ASC
        LIMIT $2`,
      [projectId, MODULE_LIMIT + 1],
    ),
    pool.query(
      `SELECT tc.id, tc.title, m.name AS module_name, tc.description, tc.preconditions,
              tc.expected_result, tc.priority, tc.status
         FROM test_cases tc
         JOIN modules m ON m.id = tc.module_id
        WHERE tc.project_id = $1 AND tc.is_active = TRUE
        ORDER BY tc.updated_at DESC, tc.id DESC
        LIMIT $2`,
      [projectId, CASE_LIMIT + 1],
    ),
  ]);

  const projectRow = projectResult.rows[0];
  if (!projectRow) throw new Error("Project not found.");

  const modules: VerifiedModule[] = moduleResult.rows.slice(0, MODULE_LIMIT).map((row: Record<string, unknown>) => ({
    id: Number(row.id),
    name: String(row.name),
    code: String(row.code),
    description: shorten(row.description, 500),
  }));

  const cases: VerifiedCase[] = caseResult.rows.slice(0, CASE_LIMIT).map((row: Record<string, unknown>) => ({
    id: Number(row.id),
    title: String(row.title),
    moduleName: String(row.module_name),
    description: shorten(row.description, 1000),
    preconditions: shorten(row.preconditions, 1000),
    expectedResult: shorten(row.expected_result, 1000),
    priority: String(row.priority),
    status: String(row.status),
    steps: [],
  }));

  if (cases.length > 0) {
    const ids = cases.map((item) => item.id);
    const stepsResult = await pool.query(
      `SELECT test_case_id, step_order, action, expected_result
         FROM test_steps
        WHERE test_case_id = ANY($1::bigint[])
        ORDER BY test_case_id ASC, step_order ASC`,
      [ids],
    );
    const byCase = new Map<number, VerifiedCaseStep[]>();
    for (const row of stepsResult.rows) {
      const caseId = Number(row.test_case_id);
      const list = byCase.get(caseId) ?? [];
      if (list.length < STEP_LIMIT) {
        list.push({
          action: shorten(row.action, 1000),
          expectedResult: shorten(row.expected_result, 1000),
        });
        byCase.set(caseId, list);
      }
    }
    for (const item of cases) item.steps = byCase.get(item.id) ?? [];
  }

  const context: AiProjectContext = {
    generatedAt: new Date().toISOString(),
    project: {
      id: Number(projectRow.id),
      name: String(projectRow.name),
      code: String(projectRow.code),
      description: shorten(projectRow.description, 2000),
    },
    modules,
    existingCases: cases,
    truncated:
      moduleResult.rows.length > MODULE_LIMIT ||
      caseResult.rows.length > CASE_LIMIT ||
      cases.some((item) => item.steps.length >= STEP_LIMIT),
  };

  return context;
}

export function contextDigest(context: AiProjectContext): string {
  return createHash("sha256").update(JSON.stringify(context)).digest("hex");
}

