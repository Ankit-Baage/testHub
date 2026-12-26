import "server-only";

import { pool } from "../db";
import type { Role } from "../../config/auth";

export type TeamUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  isActive: boolean;
  avatarPath: string | null;
  designation: string;
  yearOfJoining: number | null;
  createdAt: Date;
  lastLoginAt: Date | null;
  updatedAt: Date;
};

const TEAM_USER_COLUMNS = `id, email, name, role, is_active, avatar_path, designation, year_of_joining, created_at, last_login_at, updated_at`;

function mapUser(row: Record<string, unknown>): TeamUser {
  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    role: row.role as Role,
    isActive: Boolean(row.is_active),
    avatarPath: row.avatar_path ? String(row.avatar_path) : null,
    designation: String(row.designation ?? ""),
    yearOfJoining:
      row.year_of_joining === null || row.year_of_joining === undefined
        ? null
        : Number(row.year_of_joining),
    createdAt: row.created_at as Date,
    lastLoginAt: (row.last_login_at as Date | null) ?? null,
    updatedAt: (row.updated_at as Date | null) ?? (row.created_at as Date),
  };
}

export async function listTesters(): Promise<TeamUser[]> {
  const result = await pool.query(
    `SELECT ${TEAM_USER_COLUMNS}
       FROM users
      WHERE role = 'tester'
      ORDER BY is_active DESC, name ASC, id ASC`,
  );
  return result.rows.map(mapUser);
}

export async function listAllUsers(): Promise<TeamUser[]> {
  const result = await pool.query(
    `SELECT ${TEAM_USER_COLUMNS}
       FROM users
      ORDER BY role ASC, is_active DESC, name ASC`,
  );
  return result.rows.map(mapUser);
}

export async function getUserById(userId: number): Promise<TeamUser | null> {
  const result = await pool.query(
    `SELECT ${TEAM_USER_COLUMNS}
       FROM users
      WHERE id = $1`,
    [userId],
  );
  const row = result.rows[0];
  return row ? mapUser(row) : null;
}

export async function createTester(input: {
  email: string;
  name: string;
}): Promise<TeamUser> {
  const result = await pool.query(
    `INSERT INTO users (email, name, role, is_active)
     VALUES ($1, $2, 'tester', TRUE)
     RETURNING ${TEAM_USER_COLUMNS}`,
    [input.email, input.name],
  );
  return mapUser(result.rows[0]);
}

export async function setUserActive(input: {
  userId: number;
  isActive: boolean;
}): Promise<TeamUser | null> {
  const result = await pool.query(
    `UPDATE users
        SET is_active = $2,
            updated_at = now()
      WHERE id = $1 AND role = 'tester'
      RETURNING ${TEAM_USER_COLUMNS}`,
    [input.userId, input.isActive],
  );
  const row = result.rows[0];
  return row ? mapUser(row) : null;
}
