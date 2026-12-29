import { pool } from "../db";
import { isRole, type Role } from "../../config/auth";

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  passwordHash: string | null;
  mustChangePassword: boolean;
  avatarPath: string | null;
  designation: string;
  yearOfJoining: number | null;
};

export type UserProfile = {
  id: string;
  email: string;
  name: string;
  role: Role;
  isActive: boolean;
  hasPersonalPassword: boolean;
  avatarPath: string | null;
  designation: string;
  yearOfJoining: number | null;
  createdAt: Date;
  lastLoginAt: Date | null;
  updatedAt: Date;
};

/**
 * Single lookup used by both the sign-in verifier and the login action.
 * Unknown or inactive roles are denied rather than defaulted to a role.
 */
export async function findActiveUserByEmail(
  email: string,
): Promise<AuthUser | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;

  const result = await pool.query(
    `SELECT id, email, name, role, password_hash, must_change_password, avatar_path, designation, year_of_joining
       FROM users
      WHERE lower(email) = $1 AND is_active = true`,
    [normalized],
  );
  const row = result.rows[0];
  if (!row) return null;
  if (!isRole(String(row.role))) return null;

  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    role: row.role as Role,
    passwordHash: row.password_hash ? String(row.password_hash) : null,
    mustChangePassword: Boolean(row.must_change_password),
    avatarPath: row.avatar_path ? String(row.avatar_path) : null,
    designation: String(row.designation ?? ""),
    yearOfJoining: row.year_of_joining === null || row.year_of_joining === undefined
      ? null
      : Number(row.year_of_joining),
  };
}

export async function getUserProfileById(userId: string): Promise<UserProfile | null> {
  const result = await pool.query(
    `SELECT id, email, name, role, is_active, password_hash, avatar_path,
            designation, year_of_joining, created_at, last_login_at, updated_at
       FROM users
      WHERE id = $1`,
    [userId],
  );
  const row = result.rows[0];
  if (!row) return null;
  if (!isRole(String(row.role))) return null;

  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    role: row.role as Role,
    isActive: Boolean(row.is_active),
    hasPersonalPassword: Boolean(row.password_hash),
    avatarPath: row.avatar_path ? String(row.avatar_path) : null,
    designation: String(row.designation ?? ""),
    yearOfJoining: row.year_of_joining === null || row.year_of_joining === undefined
      ? null
      : Number(row.year_of_joining),
    createdAt: row.created_at as Date,
    lastLoginAt: (row.last_login_at as Date | null) ?? null,
    updatedAt: (row.updated_at as Date | null) ?? (row.created_at as Date),
  };
}

export async function updateUserProfile(input: {
  userId: string;
  name: string;
  designation: string;
  yearOfJoining: number | null;
  avatarPath?: string | null; // undefined = leave unchanged, null = clear
}): Promise<UserProfile | null> {
  const shouldUpdateAvatar = input.avatarPath !== undefined;
  const result = shouldUpdateAvatar
    ? await pool.query(
        `UPDATE users
            SET name = $2,
                designation = $3,
                year_of_joining = $4,
                avatar_path = $5,
                updated_at = now()
          WHERE id = $1
          RETURNING id, email, name, role, is_active, password_hash, avatar_path,
                    designation, year_of_joining, created_at, last_login_at, updated_at`,
        [input.userId, input.name, input.designation, input.yearOfJoining, input.avatarPath],
      )
    : await pool.query(
        `UPDATE users
            SET name = $2,
                designation = $3,
                year_of_joining = $4,
                updated_at = now()
          WHERE id = $1
          RETURNING id, email, name, role, is_active, password_hash, avatar_path,
                    designation, year_of_joining, created_at, last_login_at, updated_at`,
        [input.userId, input.name, input.designation, input.yearOfJoining],
      );

  const row = result.rows[0];
  if (!row) return null;

  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    role: row.role as Role,
    isActive: Boolean(row.is_active),
    hasPersonalPassword: Boolean(row.password_hash),
    avatarPath: row.avatar_path ? String(row.avatar_path) : null,
    designation: String(row.designation ?? ""),
    yearOfJoining: row.year_of_joining === null || row.year_of_joining === undefined
      ? null
      : Number(row.year_of_joining),
    createdAt: row.created_at as Date,
    lastLoginAt: (row.last_login_at as Date | null) ?? null,
    updatedAt: (row.updated_at as Date | null) ?? (row.created_at as Date),
  };
}

export async function updateUserPasswordHash(userId: string, passwordHash: string): Promise<void> {
  await pool.query(
    `UPDATE users
        SET password_hash = $2,
            must_change_password = FALSE,
            updated_at = now()
      WHERE id = $1`,
    [userId, passwordHash],
  );
}

export async function userMustChangePassword(userId: string): Promise<boolean> {
  const result = await pool.query(
    "SELECT must_change_password FROM users WHERE id = $1 AND is_active = TRUE AND removed_at IS NULL",
    [userId],
  );
  return Boolean(result.rows[0]?.must_change_password);
}

export async function touchLastLogin(userId: string) {
  await pool.query("UPDATE users SET last_login_at = now() WHERE id = $1", [
    userId,
  ]);
}
