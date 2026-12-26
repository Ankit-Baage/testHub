import "server-only";

import { pool } from "../db";
import type { AccessUser } from "../auth/permissions";

export type TestCaseRow = {
  id: number;
  projectId: number;
  projectName: string;
  moduleId: number;
  moduleName: string;
  moduleCode: string;
  suiteId: number | null;
  title: string;
  description: string;
  preconditions: string;
  expectedResult: string;
  testType: "MANUAL" | "AUTOMATED";
  priority: string;
  severity: string;
  status: string;
  approvalStatus: string;
  isPublished: boolean;
  publishedBy: string | null;
  publishedAt: Date | null;
  createdBy: string;
  ownerId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type TestStepRow = { stepOrder: number; action: string; expectedResult: string };

function mapCase(row: Record<string, unknown>): TestCaseRow {
  return {
    id: Number(row.id),
    projectId: Number(row.project_id),
    projectName: String(row.project_name),
    moduleId: Number(row.module_id),
    moduleName: String(row.module_name),
    moduleCode: String(row.module_code),
    suiteId: row.suite_id === null ? null : Number(row.suite_id),
    title: String(row.title),
    description: String(row.description ?? ""),
    preconditions: String(row.preconditions ?? ""),
    expectedResult: String(row.expected_result ?? ""),
    testType: row.test_type as "MANUAL" | "AUTOMATED",
    priority: String(row.priority),
    severity: String(row.severity),
    status: String(row.status),
    approvalStatus: String(row.approval_status),
    isPublished: Boolean(row.is_published),
    publishedBy: row.published_by === null || row.published_by === undefined ? null : String(row.published_by),
    publishedAt: (row.published_at as Date | null) ?? null,
    createdBy: String(row.created_by),
    ownerId: row.owner_id === null ? null : String(row.owner_id),
    createdAt: row.created_at as Date,
    updatedAt: row.updated_at as Date,
  };
}

const caseSelect = `
  SELECT tc.id, tc.project_id, p.name AS project_name,
         tc.module_id, m.name AS module_name, m.code AS module_code,
         tc.suite_id, tc.title, tc.description, tc.preconditions, tc.expected_result,
         tc.test_type, tc.priority, tc.severity, tc.status, tc.approval_status,
         tc.created_by, tc.owner_id, tc.is_published, tc.published_by, tc.published_at,
         tc.created_at, tc.updated_at
    FROM test_cases tc
    JOIN projects p ON p.id = tc.project_id
    JOIN modules m ON m.id = tc.module_id`;

function visibleCaseWhere(user: AccessUser, params: unknown[]) {
  params.push(user.id);
  const u = `$${params.length}`;
  return `WHERE tc.is_active = TRUE AND EXISTS (
    SELECT 1 FROM projects vp
    JOIN organization_members om ON om.organization_id = vp.organization_id
    WHERE vp.id = tc.project_id AND om.user_id = ${u} AND om.is_active = TRUE
  )`;
}

export async function listTestCasesForUser(user: AccessUser, filters?: { projectId?: number; moduleId?: number }) {
  const params: unknown[] = [];
  let where = visibleCaseWhere(user, params);
  if (filters?.projectId) {
    params.push(filters.projectId);
    where += ` AND tc.project_id = $${params.length}`;
  }
  if (filters?.moduleId) {
    params.push(filters.moduleId);
    where += ` AND tc.module_id = $${params.length}`;
  }
  const result = await pool.query(
    `${caseSelect} ${where} ORDER BY tc.updated_at DESC, tc.id DESC LIMIT 200`,
    params,
  );
  return result.rows.map(mapCase);
}

export async function getTestCaseById(user: AccessUser, caseId: number): Promise<TestCaseRow | null> {
  const params: unknown[] = [];
  let where = visibleCaseWhere(user, params);
  params.push(caseId);
  where += ` AND tc.id = $${params.length}`;
  const result = await pool.query(`${caseSelect} ${where}`, params);
  const row = result.rows[0];
  return row ? mapCase(row) : null;
}

export async function getTestSteps(caseId: number): Promise<TestStepRow[]> {
  const result = await pool.query(
    `SELECT step_order, action, expected_result
       FROM test_steps WHERE test_case_id = $1 ORDER BY step_order ASC`,
    [caseId],
  );
  return result.rows.map((row) => ({
    stepOrder: Number(row.step_order),
    action: String(row.action),
    expectedResult: String(row.expected_result ?? ""),
  }));
}

export type CaseInput = {
  projectId: number;
  moduleId: number;
  title: string;
  description: string;
  preconditions: string;
  expectedResult: string;
  testType: "MANUAL" | "AUTOMATED";
  priority: string;
  severity: string;
  status: string;
  ownerId: number | null;
  steps: TestStepRow[];
  createdBy: string;
};

export async function createTestCase(input: CaseInput): Promise<number> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `INSERT INTO test_cases
         (project_id, module_id, title, description, preconditions, expected_result,
          test_type, priority, severity, status, approval_status, created_by, owner_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'APPROVED',$11,$12)
       RETURNING id`,
      [
        input.projectId, input.moduleId, input.title, input.description,
        input.preconditions, input.expectedResult, input.testType,
        input.priority, input.severity, input.status, input.createdBy, input.ownerId,
      ],
    );
    const caseId = Number(result.rows[0].id);
    for (const step of input.steps) {
      await client.query(
        `INSERT INTO test_steps (test_case_id, step_order, action, expected_result)
         VALUES ($1,$2,$3,$4)`,
        [caseId, step.stepOrder, step.action, step.expectedResult],
      );
    }
    await client.query("COMMIT");
    return caseId;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function updateTestCase(caseId: number, input: Omit<CaseInput, "createdBy">): Promise<boolean> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `UPDATE test_cases
          SET project_id=$2, module_id=$3, title=$4, description=$5, preconditions=$6,
              expected_result=$7, test_type=$8, priority=$9, severity=$10, status=$11,
              owner_id=$12, updated_at=now()
        WHERE id=$1 AND is_active=TRUE
        RETURNING id`,
      [
        caseId, input.projectId, input.moduleId, input.title, input.description,
        input.preconditions, input.expectedResult, input.testType, input.priority,
        input.severity, input.status, input.ownerId,
      ],
    );
    if (result.rowCount === 0) {
      await client.query("ROLLBACK");
      return false;
    }
    await client.query("DELETE FROM test_steps WHERE test_case_id = $1", [caseId]);
    for (const step of input.steps) {
      await client.query(
        `INSERT INTO test_steps (test_case_id, step_order, action, expected_result)
         VALUES ($1,$2,$3,$4)`,
        [caseId, step.stepOrder, step.action, step.expectedResult],
      );
    }
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function setTestCasePublished(input: {
  caseId: number;
  published: boolean;
  publishedBy: string;
}): Promise<boolean> {
  const result = await pool.query(
    `UPDATE test_cases
        SET is_published = $2,
            published_by = CASE WHEN $2 THEN $3 ELSE NULL END,
            published_at = CASE WHEN $2 THEN now() ELSE NULL END,
            updated_at = now()
      WHERE id = $1 AND is_active = TRUE
      RETURNING id`,
    [input.caseId, input.published, input.publishedBy],
  );
  return (result.rowCount ?? 0) > 0;
}
