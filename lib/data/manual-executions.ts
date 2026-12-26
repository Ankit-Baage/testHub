import "server-only";

import { pool } from "../db";
import type { AccessUser } from "../auth/permissions";
import { isAdmin } from "../../config/auth";

export type ManualExecutionRow = {
  id: number;
  testCaseId: number;
  projectId: number;
  moduleId: number;
  testerId: string;
  testerName: string;
  status: "DRAFT" | "PASS" | "FAIL" | "BLOCKED" | "SKIPPED";
  expectedResult: string;
  actualResult: string;
  comments: string;
  isFinal: boolean;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ExecutionArtifactRow = {
  id: number;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: Date;
};

function mapExecution(row: Record<string, unknown>): ManualExecutionRow {
  return {
    id: Number(row.id),
    testCaseId: Number(row.test_case_id),
    projectId: Number(row.project_id),
    moduleId: Number(row.module_id),
    testerId: String(row.tester_id),
    testerName: String(row.tester_name),
    status: row.status as ManualExecutionRow["status"],
    expectedResult: String(row.expected_result ?? ""),
    actualResult: String(row.actual_result ?? ""),
    comments: String(row.comments ?? ""),
    isFinal: Boolean(row.is_final),
    startedAt: (row.started_at as Date | null) ?? null,
    completedAt: (row.completed_at as Date | null) ?? null,
    createdAt: row.created_at as Date,
    updatedAt: row.updated_at as Date,
  };
}

const select = `
  SELECT me.id, me.test_case_id, me.project_id, me.module_id, me.tester_id,
         u.name AS tester_name, me.status, me.expected_result, me.actual_result,
         me.comments, me.is_final, me.started_at, me.completed_at, me.created_at, me.updated_at
    FROM manual_test_executions me
    JOIN users u ON u.id = me.tester_id`;

export async function listManualExecutionsForCase(
  user: AccessUser,
  testCaseId: number,
): Promise<ManualExecutionRow[]> {
  const params: unknown[] = [testCaseId];
  params.push(user.id);
  const where = `WHERE me.test_case_id = $1 AND EXISTS (
    SELECT 1 FROM projects p
    JOIN organization_members om ON om.organization_id = p.organization_id
    WHERE p.id = me.project_id AND om.user_id = $2 AND om.is_active = TRUE
  )`;
  const result = await pool.query(`${select} ${where} ORDER BY me.created_at DESC, me.id DESC`, params);
  return result.rows.map(mapExecution);
}

export async function getManualExecutionById(
  user: AccessUser,
  executionId: number,
): Promise<ManualExecutionRow | null> {
  const params: unknown[] = [executionId, user.id];
  const where = `WHERE me.id = $1 AND EXISTS (
    SELECT 1 FROM projects p
    JOIN organization_members om ON om.organization_id = p.organization_id
    WHERE p.id = me.project_id AND om.user_id = $2 AND om.is_active = TRUE
  )`;
  const result = await pool.query(`${select} ${where}`, params);
  const row = result.rows[0];
  return row ? mapExecution(row) : null;
}

export async function getManualExecutionArtifacts(executionId: number): Promise<ExecutionArtifactRow[]> {
  const result = await pool.query(
    `SELECT a.id, a.original_name, a.mime_type, a.size_bytes, a.created_at
       FROM manual_execution_artifacts mea
       JOIN artifacts a ON a.id = mea.artifact_id
      WHERE mea.manual_execution_id = $1
      ORDER BY a.created_at DESC, a.id DESC`,
    [executionId],
  );
  return result.rows.map((row) => ({
    id: Number(row.id),
    originalName: String(row.original_name),
    mimeType: String(row.mime_type),
    sizeBytes: Number(row.size_bytes),
    createdAt: row.created_at as Date,
  }));
}

export type ManualExecutionInput = {
  testCaseId: number;
  projectId: number;
  moduleId: number;
  testerId: string;
  status: ManualExecutionRow["status"];
  expectedResult: string;
  actualResult: string;
  comments: string;
  isFinal: boolean;
};

export async function createManualExecution(input: ManualExecutionInput): Promise<number> {
  const result = await pool.query(
    `INSERT INTO manual_test_executions
       (test_case_id, project_id, module_id, tester_id, status, expected_result, actual_result,
        comments, is_final, started_at, completed_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9, now(), CASE WHEN $9 THEN now() ELSE NULL END)
     RETURNING id`,
    [
      input.testCaseId,
      input.projectId,
      input.moduleId,
      input.testerId,
      input.status,
      input.expectedResult,
      input.actualResult,
      input.comments,
      input.isFinal,
    ],
  );
  return Number(result.rows[0].id);
}

export async function updateManualExecution(input: {
  executionId: number;
  testerId: string;
  status: ManualExecutionRow["status"];
  expectedResult: string;
  actualResult: string;
  comments: string;
  isFinal: boolean;
}): Promise<boolean> {
  const result = await pool.query(
    `UPDATE manual_test_executions
        SET status = $3,
            expected_result = $4,
            actual_result = $5,
            comments = $6,
            is_final = $7,
            completed_at = CASE WHEN $7 THEN COALESCE(completed_at, now()) ELSE NULL END,
            updated_at = now()
      WHERE id = $1 AND tester_id = $2
      RETURNING id`,
    [
      input.executionId,
      input.testerId,
      input.status,
      input.expectedResult,
      input.actualResult,
      input.comments,
      input.isFinal,
    ],
  );
  return (result.rowCount ?? 0) > 0;
}

export async function linkArtifactToManualExecution(executionId: number, artifactId: number) {
  await pool.query(
    `INSERT INTO manual_execution_artifacts (manual_execution_id, artifact_id)
     VALUES ($1, $2)
     ON CONFLICT DO NOTHING`,
    [executionId, artifactId],
  );
}

export async function canAccessManualExecutionArtifact(
  user: AccessUser,
  artifactId: number,
): Promise<boolean> {
  if (isAdmin(user.role)) {
    const result = await pool.query(
      `SELECT 1
         FROM artifacts a
        WHERE a.id = $1
          AND (
            EXISTS (SELECT 1 FROM manual_execution_artifacts mea WHERE mea.artifact_id = a.id)
            OR EXISTS (SELECT 1 FROM run_artifacts ra WHERE ra.artifact_id = a.id)
          )
        LIMIT 1`,
      [artifactId],
    );
    return (result.rowCount ?? 0) > 0;
  }

  const result = await pool.query(
    `SELECT 1
       FROM artifacts a
      WHERE a.id = $1
        AND (
          EXISTS (
            SELECT 1
              FROM manual_execution_artifacts mea
              JOIN manual_test_executions me ON me.id = mea.manual_execution_id
             WHERE mea.artifact_id = a.id
               AND (
                 me.tester_id = $2
                 OR EXISTS (SELECT 1 FROM project_assignments pa WHERE pa.project_id = me.project_id AND pa.assignee_id = $2 AND pa.is_active = TRUE)
                 OR EXISTS (SELECT 1 FROM test_assignments ta WHERE ta.module_id = me.module_id AND ta.assignee_id = $2 AND ta.is_active = TRUE)
               )
          )
          OR EXISTS (
            SELECT 1
              FROM run_artifacts ra
              JOIN test_runs r ON r.id = ra.run_id
             WHERE ra.artifact_id = a.id
               AND (
                 EXISTS (SELECT 1 FROM project_assignments pa WHERE pa.project_id = r.project_id AND pa.assignee_id = $2 AND pa.is_active = TRUE)
                 OR EXISTS (SELECT 1 FROM test_assignments ta WHERE ta.project_id = r.project_id AND ta.assignee_id = $2 AND ta.is_active = TRUE)
               )
          )
        )
      LIMIT 1`,
    [artifactId, user.id],
  );
  return (result.rowCount ?? 0) > 0;
}
