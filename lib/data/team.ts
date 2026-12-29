import "server-only";

import { pool } from "../db";
import type { Role } from "../../config/auth";
import { isAdmin } from "../../config/auth";
import { hashPasswordAsync } from "../auth/password";

export type TeamUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  teamLeadId: string | null;
  teamLeadName: string | null;
  isActive: boolean;
  removedAt: Date | null;
  avatarPath: string | null;
  designation: string;
  yearOfJoining: number | null;
  createdAt: Date;
  lastLoginAt: Date | null;
  updatedAt: Date;
};

const TEAM_USER_COLUMNS = `id, email, name, role, team_lead_id, is_active, removed_at, avatar_path, designation, year_of_joining, created_at, last_login_at, updated_at`;

function mapUser(row: Record<string, unknown>): TeamUser {
  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    role: row.role as Role,
    teamLeadId: row.team_lead_id ? String(row.team_lead_id) : null,
    teamLeadName: row.team_lead_name ? String(row.team_lead_name) : null,
    isActive: Boolean(row.is_active),
    removedAt: (row.removed_at as Date | null) ?? null,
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
      WHERE role = 'tester' AND removed_at IS NULL
      ORDER BY is_active DESC, name ASC, id ASC`,
  );
  return result.rows.map(mapUser);
}

export async function listTechLeads(): Promise<TeamUser[]> {
  const result = await pool.query(
    `SELECT ${TEAM_USER_COLUMNS} FROM users
      WHERE role = 'tech_lead' AND removed_at IS NULL
      ORDER BY is_active DESC, name ASC, id ASC`,
  );
  return result.rows.map(mapUser);
}

export async function listTeamMembersForLead(leadId: string): Promise<TeamUser[]> {
  const result = await pool.query(
    `SELECT ${TEAM_USER_COLUMNS} FROM users
      WHERE team_lead_id = $1 AND role IN ('frontend_engineer', 'backend_engineer', 'tester', 'designer')
        AND removed_at IS NULL
      ORDER BY is_active DESC, name ASC, id ASC`,
    [leadId],
  );
  return result.rows.map(mapUser);
}

export async function listAssignableTeamMembers(user: { id: string; role: string }): Promise<TeamUser[]> {
  const result = isAdmin(user.role)
    ? await pool.query(
        `SELECT ${TEAM_USER_COLUMNS} FROM users
          WHERE role IN ('frontend_engineer', 'backend_engineer', 'tester', 'designer')
            AND is_active = TRUE AND removed_at IS NULL
          ORDER BY name ASC, id ASC`,
      )
    : await pool.query(
        `SELECT ${TEAM_USER_COLUMNS} FROM users
          WHERE role IN ('frontend_engineer', 'backend_engineer', 'tester', 'designer')
            AND is_active = TRUE AND team_lead_id = $1 AND removed_at IS NULL
          ORDER BY name ASC, id ASC`,
        [user.id],
      );
  return result.rows.map(mapUser);
}

export async function listAllUsers(): Promise<TeamUser[]> {
  const result = await pool.query(
    `SELECT u.id, u.email, u.name, u.role, u.team_lead_id, u.is_active,
            u.removed_at, u.avatar_path, u.designation, u.year_of_joining, u.created_at,
            u.last_login_at, u.updated_at, lead.name AS team_lead_name
       FROM users u
       LEFT JOIN users lead ON lead.id = u.team_lead_id
      WHERE u.removed_at IS NULL
      ORDER BY CASE WHEN u.role = 'admin' THEN 0 WHEN u.role = 'tech_lead' THEN 1 ELSE 2 END,
               u.is_active DESC, u.name ASC`,
  );
  return result.rows.map(mapUser);
}

export type TeamRecord = {
  id: string;
  name: string;
  techLeadId: string;
};

export async function listTeams(): Promise<TeamRecord[]> {
  const result = await pool.query(
    `SELECT id, name, tech_lead_id
       FROM teams
      WHERE is_active = TRUE
      ORDER BY name ASC, id ASC`,
  );
  return result.rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    techLeadId: String(row.tech_lead_id),
  }));
}

export async function createTeam(input: {
  name: string;
  techLeadId: number;
  members: { userId: number; role: Exclude<Role, "admin" | "tech_lead"> }[];
  createdBy: number;
}): Promise<{ id: number; name: string; techLeadId: number; assignedCount: number }> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const lead = await client.query(
      `SELECT id FROM users
        WHERE id = $1 AND role = 'tech_lead' AND is_active = TRUE AND removed_at IS NULL
        FOR UPDATE`,
      [input.techLeadId],
    );
    if (!lead.rowCount) throw new Error("Choose an active Tech Lead.");

    const existingTeam = await client.query(
      "SELECT 1 FROM teams WHERE tech_lead_id = $1 AND is_active = TRUE",
      [input.techLeadId],
    );
    if (existingTeam.rowCount) throw new Error("This Tech Lead already has a team. Choose another Tech Lead.");

    const memberIds = input.members.map((member) => member.userId);
    if (new Set(memberIds).size !== memberIds.length) {
      throw new Error("Each member can only be selected once.");
    }

    if (memberIds.length > 0) {
      const selected = await client.query(
        `SELECT id, role FROM users
          WHERE id = ANY($1::bigint[]) AND is_active = TRUE AND removed_at IS NULL
          ORDER BY id FOR UPDATE`,
        [memberIds],
      );
      if (selected.rowCount !== memberIds.length) {
        throw new Error("One or more selected members are inactive or unavailable.");
      }
      const actualRoles = new Map(selected.rows.map((row) => [Number(row.id), String(row.role)]));
      if (input.members.some((member) => actualRoles.get(member.userId) !== member.role)) {
        throw new Error("A selected member does not match the role group they were chosen from.");
      }
    }

    const teamResult = await client.query(
      `INSERT INTO teams (name, tech_lead_id, created_by)
       VALUES ($1, $2, $3)
       RETURNING id`,
      [input.name, input.techLeadId, input.createdBy],
    );
    const teamId = Number(teamResult.rows[0].id);

    if (memberIds.length > 0) {
      await client.query(
        `UPDATE users SET team_lead_id = $1, updated_at = now()
          WHERE id = ANY($2::bigint[])`,
        [input.techLeadId, memberIds],
      );
    }

    await client.query("COMMIT");
    return { id: teamId, name: input.name, techLeadId: input.techLeadId, assignedCount: memberIds.length };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function getUserById(userId: number): Promise<TeamUser | null> {
  const result = await pool.query(
    `SELECT ${TEAM_USER_COLUMNS}
       FROM users
      WHERE id = $1 AND removed_at IS NULL`,
    [userId],
  );
  const row = result.rows[0];
  return row ? mapUser(row) : null;
}

export async function createTeamMember(input: {
  email: string;
  name: string;
  role: Exclude<Role, "admin">;
  teamLeadId: number | null;
}): Promise<TeamUser> {
  const passwordHash = await hashPasswordAsync("Pass@123");
  if (input.role === "tech_lead" && input.teamLeadId !== null) {
    throw new Error("A Tech Lead cannot be assigned to another Tech Lead.");
  }
  if (input.role !== "tech_lead") {
    if (input.teamLeadId === null) throw new Error("Team members must be assigned to a Tech Lead.");
    const lead = await pool.query(
      `SELECT 1 FROM users WHERE id = $1 AND role = 'tech_lead' AND is_active = TRUE`,
      [input.teamLeadId],
    );
    if (!lead.rowCount) throw new Error("Select an active Tech Lead.");
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `INSERT INTO users (email, name, role, team_lead_id, is_active, password_hash, must_change_password)
       VALUES ($1, $2, $3, $4, TRUE, $5, TRUE)
       RETURNING ${TEAM_USER_COLUMNS}`,
      [input.email, input.name, input.role, input.teamLeadId, passwordHash],
    );
    await client.query(
      `INSERT INTO organization_members (organization_id, user_id, member_role, is_active)
       SELECT id, $1, 'member', TRUE FROM organizations WHERE is_active = TRUE
       ON CONFLICT (organization_id, user_id) DO UPDATE
         SET member_role = 'member', is_active = TRUE, updated_at = now()`,
      [result.rows[0].id],
    );
    await client.query("COMMIT");
    return mapUser(result.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function setUserActive(input: {
  userId: number;
  isActive: boolean;
}): Promise<TeamUser | null> {
  const result = await pool.query(
    `UPDATE users
        SET is_active = $2,
            updated_at = now()
      WHERE id = $1 AND role <> 'admin' AND removed_at IS NULL
      RETURNING ${TEAM_USER_COLUMNS}`,
    [input.userId, input.isActive],
  );
  const row = result.rows[0];
  return row ? mapUser(row) : null;
}

export async function assignUserToTechLead(input: {
  userId: number;
  techLeadId: number | null;
}): Promise<TeamUser | null> {
  if (input.techLeadId !== null) {
    const lead = await pool.query(
      `SELECT 1 FROM users WHERE id = $1 AND role = 'tech_lead' AND is_active = TRUE`,
      [input.techLeadId],
    );
    if (!lead.rowCount) return null;
  }
  const result = await pool.query(
    `UPDATE users
        SET team_lead_id = $2, updated_at = now()
      WHERE id = $1 AND role IN ('frontend_engineer', 'backend_engineer', 'tester', 'designer')
        AND removed_at IS NULL
      RETURNING ${TEAM_USER_COLUMNS}`,
    [input.userId, input.techLeadId],
  );
  const row = result.rows[0];
  return row ? mapUser(row) : null;
}

export async function removeTeamMember(userId: number): Promise<TeamUser | null> {
  const member = await pool.query(
    `SELECT role FROM users WHERE id = $1 AND role <> 'admin' AND removed_at IS NULL`,
    [userId],
  );
  if (!member.rowCount) return null;
  if (member.rows[0].role === "tech_lead") {
    const assigned = await pool.query(
      `SELECT 1 FROM users WHERE team_lead_id = $1 AND removed_at IS NULL LIMIT 1`,
      [userId],
    );
    if (assigned.rowCount) {
      throw new Error("Reassign this Tech Lead's team members before removing the Tech Lead.");
    }
  }

  const result = await pool.query(
    `UPDATE users
        SET is_active = FALSE, removed_at = now(), team_lead_id = NULL, updated_at = now()
      WHERE id = $1 AND role <> 'admin' AND removed_at IS NULL
      RETURNING ${TEAM_USER_COLUMNS}`,
    [userId],
  );
  if (result.rowCount) {
    await Promise.all([
      pool.query(
        `UPDATE organization_members SET is_active = FALSE, updated_at = now() WHERE user_id = $1`,
        [userId],
      ),
      pool.query(`UPDATE project_assignments SET is_active = FALSE WHERE assignee_id = $1`, [userId]),
      pool.query(`UPDATE test_assignments SET is_active = FALSE WHERE assignee_id = $1`, [userId]),
      pool.query(`UPDATE projects SET tech_lead_id = NULL, updated_at = now() WHERE tech_lead_id = $1`, [userId]),
    ]);
  }
  const row = result.rows[0];
  return row ? mapUser(row) : null;
}
