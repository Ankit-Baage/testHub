import "server-only";

import type { PoolClient } from "pg";
import { pool } from "../db";

export type ActivityDetails = Record<string, unknown>;

type Db = Pick<PoolClient, "query">;

export async function recordActivity(
  db: Db,
  input: {
    actorId: string;
    entityType: string;
    entityId?: number | null;
    action: string;
    details?: ActivityDetails;
  },
) {
  await db.query(
    `INSERT INTO activity_log (actor_id, entity_type, entity_id, action, details)
     VALUES ($1, $2, $3, $4, $5::jsonb)`,
    [
      input.actorId,
      input.entityType,
      input.entityId ?? null,
      input.action,
      JSON.stringify(input.details ?? {}),
    ],
  );
}

export async function listRecentActivity(limit = 20) {
  const safeLimit = Math.max(1, Math.min(limit, 100));
  const result = await pool.query(
    `SELECT a.id, a.entity_type, a.entity_id, a.action, a.details, a.created_at,
            u.name AS actor_name, u.email AS actor_email
       FROM activity_log a
       JOIN users u ON u.id = a.actor_id
      ORDER BY a.created_at DESC, a.id DESC
      LIMIT $1`,
    [safeLimit],
  );
  return result.rows.map((row) => ({
    id: Number(row.id),
    entityType: String(row.entity_type),
    entityId: row.entity_id === null ? null : Number(row.entity_id),
    action: String(row.action),
    details: (row.details ?? {}) as ActivityDetails,
    createdAt: row.created_at as Date,
    actorName: String(row.actor_name),
    actorEmail: String(row.actor_email),
  }));
}

export type ProjectChangeHistoryRow = {
  id: number;
  entityId: number | null;
  action: string;
  details: ActivityDetails;
  createdAt: Date;
  actorName: string;
};

function mapHistoryRow(row: Record<string, unknown>): ProjectChangeHistoryRow {
  return {
    id: Number(row.id),
    entityId: row.entity_id === null ? null : Number(row.entity_id),
    action: String(row.action),
    details: (row.details && typeof row.details === "object" ? row.details : {}) as ActivityDetails,
    createdAt: row.created_at as Date,
    actorName: String(row.actor_name),
  };
}

export async function listProjectChangeHistory(projectId: number, limit = 50): Promise<ProjectChangeHistoryRow[]> {
  const safeLimit = Math.max(1, Math.min(limit, 100));
  const result = await pool.query(
    `SELECT a.id, a.entity_id, a.action, a.details, a.created_at, u.name AS actor_name
       FROM activity_log a
       JOIN users u ON u.id = a.actor_id
      WHERE (a.entity_type = 'project' AND a.entity_id = $1)
         OR (a.entity_type = 'project_assignment' AND a.details->>'projectId' = $1::text)
         OR (a.entity_type = 'testing_assignment' AND a.details->>'projectId' = $1::text AND a.details->>'scope' = 'PROJECT')
      ORDER BY a.created_at DESC, a.id DESC
      LIMIT $2`,
    [projectId, safeLimit],
  );
  return result.rows.map(mapHistoryRow);
}

export async function listModuleChangeHistory(projectId: number, moduleIds: number[], limit = 100): Promise<ProjectChangeHistoryRow[]> {
  if (moduleIds.length === 0) return [];
  const safeLimit = Math.max(1, Math.min(limit, 200));
  const ids = moduleIds.map(String);
  const result = await pool.query(
    `SELECT a.id, a.entity_id, a.action, a.details, a.created_at, u.name AS actor_name
       FROM activity_log a
       JOIN users u ON u.id = a.actor_id
      WHERE (a.entity_type = 'module' AND a.entity_id::text = ANY($2::text[]))
         OR (a.entity_type = 'test_assignment'
             AND a.details->>'projectId' = $1::text
             AND a.details->>'moduleId' = ANY($2::text[]))
         OR (a.entity_type = 'testing_assignment'
             AND a.details->>'projectId' = $1::text
             AND a.details->>'moduleId' = ANY($2::text[]))
      ORDER BY a.created_at DESC, a.id DESC
      LIMIT $3`,
    [projectId, ids, safeLimit],
  );
  return result.rows.map(mapHistoryRow);
}
