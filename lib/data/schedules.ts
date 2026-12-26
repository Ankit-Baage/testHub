import "server-only";

import { pool } from "../db";
import type { AccessUser } from "../auth/permissions";
import { isAdmin } from "../../config/auth";
import { computeNextRunAt } from "../../worker/schedule-functions.mjs";

export const scheduleIntervalMinutes = [15, 30, 60, 180, 720, 1440] as const;
export type ScheduleIntervalMinutes = (typeof scheduleIntervalMinutes)[number];

export function isScheduleIntervalMinutes(value: unknown): value is ScheduleIntervalMinutes {
  return scheduleIntervalMinutes.includes(value as ScheduleIntervalMinutes);
}

export function parseScheduleIntervalMinutes(value: unknown): ScheduleIntervalMinutes | null {
  const n = Number(value);
  return isScheduleIntervalMinutes(n) ? n : null;
}

export function nextRunAt(minutes: ScheduleIntervalMinutes, from = new Date()): Date {
  return computeNextRunAt(from, minutes);
}

export type ScheduledRunRow = {
  id: number;
  projectId: number;
  projectName: string;
  name: string;
  commandLabel: string;
  environmentName: string;
  intervalMinutes: number;
  isEnabled: boolean;
  nextRunAt: Date;
  lastRunAt: Date | null;
  lastRunId: number | null;
  lastError: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
};

function mapSchedule(row: Record<string, unknown>): ScheduledRunRow {
  return {
    id: Number(row.id),
    projectId: Number(row.project_id),
    projectName: String(row.project_name),
    name: String(row.name),
    commandLabel: String(row.command_label ?? ""),
    environmentName: String(row.environment_name ?? ""),
    intervalMinutes: Number(row.interval_minutes),
    isEnabled: Boolean(row.is_enabled),
    nextRunAt: row.next_run_at as Date,
    lastRunAt: (row.last_run_at as Date | null) ?? null,
    lastRunId: row.last_run_id === null ? null : Number(row.last_run_id),
    lastError: String(row.last_error ?? ""),
    createdBy: String(row.created_by),
    createdAt: row.created_at as Date,
    updatedAt: row.updated_at as Date,
  };
}

// The stored command and working directory are intentionally excluded: only admins
// configure them on the server, and they are never returned to testers.
const select = `
  SELECT s.id, s.project_id, p.name AS project_name, s.name, s.command_label,
         s.environment_name, s.interval_minutes, s.is_enabled, s.next_run_at,
         s.last_run_at, s.last_run_id, s.last_error, s.created_by, s.created_at, s.updated_at
    FROM scheduled_runs s
    JOIN projects p ON p.id = s.project_id`;

export async function listSchedulesForUser(
  user: AccessUser,
  projectId?: number,
): Promise<ScheduledRunRow[]> {
  const params: unknown[] = [];
  let where = "WHERE TRUE";
  if (!isAdmin(user.role)) {
    params.push(user.id);
    where += ` AND (
      EXISTS (SELECT 1 FROM project_assignments pa WHERE pa.project_id = s.project_id AND pa.assignee_id = $${params.length} AND pa.is_active = TRUE)
      OR EXISTS (SELECT 1 FROM test_assignments ta WHERE ta.project_id = s.project_id AND ta.assignee_id = $${params.length} AND ta.is_active = TRUE)
    )`;
  }
  if (projectId) {
    params.push(projectId);
    where += ` AND s.project_id = $${params.length}`;
  }
  const result = await pool.query(
    `${select} ${where} ORDER BY s.next_run_at ASC, s.id ASC LIMIT 100`,
    params,
  );
  return result.rows.map(mapSchedule);
}

export async function getScheduleByIdForUser(
  user: AccessUser,
  id: number,
): Promise<ScheduledRunRow | null> {
  const params: unknown[] = [id];
  let where = "WHERE s.id = $1";
  if (!isAdmin(user.role)) {
    params.push(user.id);
    where += ` AND (
      EXISTS (SELECT 1 FROM project_assignments pa WHERE pa.project_id = s.project_id AND pa.assignee_id = $${params.length} AND pa.is_active = TRUE)
      OR EXISTS (SELECT 1 FROM test_assignments ta WHERE ta.project_id = s.project_id AND ta.assignee_id = $${params.length} AND ta.is_active = TRUE)
    )`;
  }
  const result = await pool.query(`${select} ${where}`, params);
  const row = result.rows[0];
  return row ? mapSchedule(row) : null;
}

export async function getScheduleByIdAdmin(id: number): Promise<ScheduledRunRow | null> {
  const result = await pool.query(`${select} WHERE s.id = $1`, [id]);
  const row = result.rows[0];
  return row ? mapSchedule(row) : null;
}

export async function createSchedule(input: {
  projectId: number;
  name: string;
  commandLabel: string;
  command: string;
  workingDirectory: string;
  environmentName: string;
  intervalMinutes: ScheduleIntervalMinutes;
  nextRunAt: Date;
  createdBy: string;
}): Promise<number> {
  const result = await pool.query(
    `INSERT INTO scheduled_runs
      (project_id, name, command_label, command, working_directory, environment_name,
       interval_minutes, next_run_at, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
     RETURNING id`,
    [
      input.projectId,
      input.name,
      input.commandLabel,
      input.command,
      input.workingDirectory,
      input.environmentName,
      input.intervalMinutes,
      input.nextRunAt,
      input.createdBy,
    ],
  );
  return Number(result.rows[0].id);
}

export async function setScheduleEnabled(id: number, enabled: boolean): Promise<void> {
  await pool.query(
    `UPDATE scheduled_runs SET is_enabled=$2, last_error='', updated_at=now() WHERE id=$1`,
    [id, enabled],
  );
}

export async function deleteSchedule(id: number): Promise<void> {
  await pool.query(`DELETE FROM scheduled_runs WHERE id=$1`, [id]);
}
