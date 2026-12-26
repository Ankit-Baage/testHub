import "server-only";

import { pool } from "../db";
import type { AccessUser } from "../auth/permissions";
import { isAdmin } from "../../config/auth";

export const qualityGatePolicyTypes = [
  "NO_FAILED_MANUAL_EXECUTIONS",
  "LATEST_RUN_COMPLETED",
  "NO_PENDING_REPORT_REVIEWS",
] as const;

export type QualityGatePolicyType = (typeof qualityGatePolicyTypes)[number];

export type QualityGatePolicyRow = {
  id: number;
  projectId: number;
  name: string;
  policyType: QualityGatePolicyType;
  isEnabled: boolean;
  config: Record<string, unknown>;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
};

export type QualityGateEvaluation = {
  policyId: number;
  name: string;
  policyType: QualityGatePolicyType;
  enabled: boolean;
  status: "PASS" | "FAIL" | "NOT_APPLICABLE";
  reason: string;
  evidence: Record<string, unknown>;
};

function mapPolicy(row: Record<string, unknown>): QualityGatePolicyRow {
  return {
    id: Number(row.id),
    projectId: Number(row.project_id),
    name: String(row.name),
    policyType: row.policy_type as QualityGatePolicyType,
    isEnabled: Boolean(row.is_enabled),
    config: (row.config as Record<string, unknown>) ?? {},
    createdBy: String(row.created_by),
    createdAt: row.created_at as Date,
    updatedAt: row.updated_at as Date,
  };
}

export function isQualityGatePolicyType(value: string): value is QualityGatePolicyType {
  return (qualityGatePolicyTypes as readonly string[]).includes(value);
}

export async function listQualityGatePolicies(projectId: number): Promise<QualityGatePolicyRow[]> {
  const result = await pool.query(
    `SELECT id, project_id, name, policy_type, is_enabled, config, created_by, created_at, updated_at
       FROM quality_gate_policies
      WHERE project_id = $1
      ORDER BY created_at DESC, id DESC`,
    [projectId],
  );
  return result.rows.map(mapPolicy);
}

export async function getQualityGatePolicyById(id: number): Promise<QualityGatePolicyRow | null> {
  const result = await pool.query(
    `SELECT id, project_id, name, policy_type, is_enabled, config, created_by, created_at, updated_at
       FROM quality_gate_policies WHERE id = $1`,
    [id],
  );
  const row = result.rows[0];
  return row ? mapPolicy(row) : null;
}

export async function createQualityGatePolicy(input: {
  projectId: number;
  name: string;
  policyType: QualityGatePolicyType;
  config?: Record<string, unknown>;
  createdBy: string;
}): Promise<number> {
  const result = await pool.query(
    `INSERT INTO quality_gate_policies (project_id, name, policy_type, config, created_by)
     VALUES ($1,$2,$3,$4::jsonb,$5) RETURNING id`,
    [input.projectId, input.name, input.policyType, JSON.stringify(input.config ?? {}), input.createdBy],
  );
  return Number(result.rows[0].id);
}

export async function setQualityGatePolicyEnabled(id: number, enabled: boolean): Promise<void> {
  await pool.query(`UPDATE quality_gate_policies SET is_enabled=$2, updated_at=now() WHERE id=$1`, [id, enabled]);
}

export async function deleteQualityGatePolicy(id: number): Promise<void> {
  await pool.query(`DELETE FROM quality_gate_policies WHERE id=$1`, [id]);
}

export async function evaluateProjectQualityGates(projectId: number): Promise<QualityGateEvaluation[]> {
  const policies = await listQualityGatePolicies(projectId);
  const evaluations: QualityGateEvaluation[] = [];

  for (const policy of policies) {
    if (!policy.isEnabled) {
      evaluations.push({
        policyId: policy.id,
        name: policy.name,
        policyType: policy.policyType,
        enabled: false,
        status: "NOT_APPLICABLE",
        reason: "Policy is disabled.",
        evidence: {},
      });
      continue;
    }

    if (policy.policyType === "NO_FAILED_MANUAL_EXECUTIONS") {
      const res = await pool.query(
        `SELECT count(*)::int AS count
           FROM manual_test_executions
          WHERE project_id = $1 AND is_final = TRUE AND status IN ('FAIL', 'BLOCKED')`,
        [projectId],
      );
      const count = Number(res.rows[0]?.count ?? 0);
      evaluations.push({
        policyId: policy.id,
        name: policy.name,
        policyType: policy.policyType,
        enabled: true,
        status: count === 0 ? "PASS" : "FAIL",
        reason: count === 0
          ? "No final FAIL/BLOCKED manual executions found."
          : `${count} final manual execution(s) are FAIL/BLOCKED.`,
        evidence: { failedOrBlockedCount: count },
      });
    } else if (policy.policyType === "LATEST_RUN_COMPLETED") {
      const res = await pool.query(
        `SELECT id, status, name, finished_at, created_at
           FROM test_runs
          WHERE project_id = $1
          ORDER BY created_at DESC, id DESC
          LIMIT 1`,
        [projectId],
      );
      const row = res.rows[0];
      if (!row) {
        evaluations.push({
          policyId: policy.id,
          name: policy.name,
          policyType: policy.policyType,
          enabled: true,
          status: "NOT_APPLICABLE",
          reason: "No runs recorded for this project.",
          evidence: {},
        });
      } else {
        const status = String(row.status);
        evaluations.push({
          policyId: policy.id,
          name: policy.name,
          policyType: policy.policyType,
          enabled: true,
          status: status === "COMPLETED" ? "PASS" : "FAIL",
          reason: status === "COMPLETED"
            ? `Latest run #${row.id} completed successfully.`
            : `Latest run #${row.id} status is ${status}.`,
          evidence: { latestRunId: Number(row.id), latestRunStatus: status, latestRunName: String(row.name ?? "") },
        });
      }
    } else if (policy.policyType === "NO_PENDING_REPORT_REVIEWS") {
      const res = await pool.query(
        `SELECT count(*)::int AS count FROM test_reports WHERE project_id = $1 AND status = 'SUBMITTED'`,
        [projectId],
      );
      const count = Number(res.rows[0]?.count ?? 0);
      evaluations.push({
        policyId: policy.id,
        name: policy.name,
        policyType: policy.policyType,
        enabled: true,
        status: count === 0 ? "PASS" : "FAIL",
        reason: count === 0
          ? "No reports are waiting for review."
          : `${count} report(s) are submitted and awaiting review.`,
        evidence: { submittedReportsCount: count },
      });
    }
  }

  return evaluations;
}

export async function canManageQualityGates(user: AccessUser): Promise<boolean> {
  return isAdmin(user.role);
}

export function qualityGateTypeLabel(type: QualityGatePolicyType): string {
  switch (type) {
    case "NO_FAILED_MANUAL_EXECUTIONS":
      return "No failed/blocked manual executions";
    case "LATEST_RUN_COMPLETED":
      return "Latest run completed";
    case "NO_PENDING_REPORT_REVIEWS":
      return "No pending report reviews";
  }
}

export type ProjectGateSummary = {
  projectId: number;
  projectName: string;
  evaluations: QualityGateEvaluation[];
};

export async function listProjectGateSummaries(user: AccessUser): Promise<ProjectGateSummary[]> {
  const params: unknown[] = [];
  let where = "WHERE p.is_active = TRUE";
  if (!isAdmin(user.role)) {
    params.push(user.id);
    where += ` AND (
      EXISTS (SELECT 1 FROM project_assignments pa WHERE pa.project_id = p.id AND pa.assignee_id = $${params.length} AND pa.is_active = TRUE)
      OR EXISTS (SELECT 1 FROM test_assignments ta WHERE ta.project_id = p.id AND ta.assignee_id = $${params.length} AND ta.is_active = TRUE)
    )`;
  }
  const projects = await pool.query(
    `SELECT p.id, p.name FROM projects p ${where} ORDER BY p.name ASC`,
    params,
  );

  const summaries: ProjectGateSummary[] = [];
  for (const row of projects.rows) {
    const projectId = Number(row.id);
    const evaluations = await evaluateProjectQualityGates(projectId);
    if (evaluations.length === 0) continue;
    summaries.push({ projectId, projectName: String(row.name), evaluations });
  }
  return summaries;
}
