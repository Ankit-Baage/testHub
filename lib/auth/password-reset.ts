import "server-only";

import { pool } from "../db";
import { hashPasswordAsync } from "./password";
import {
  generateResetToken,
  hashResetToken,
  isTokenUsable,
  isValidResetTokenFormat,
} from "./password-reset-utils";

export type ResetTokenRecord = {
  id: string;
  userId: string;
  email: string;
  name: string;
  expiresAt: Date;
  usedAt: Date | null;
};

/**
 * Creates a single-use password reset token, stores only its SHA-256 hash,
 * and invalidates any previous unused tokens for the user.
 */
export async function issuePasswordResetToken(userId: string): Promise<{
  token: string;
  expiresAt: Date;
}> {
  const { token, tokenHash, expiresAt } = generateResetToken();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `UPDATE password_reset_tokens
          SET used_at = now()
        WHERE user_id = $1 AND used_at IS NULL`,
      [userId],
    );
    await client.query(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [userId, tokenHash, expiresAt],
    );
    await client.query("COMMIT");
    return { token, expiresAt };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function findPasswordResetToken(
  rawToken: string,
): Promise<ResetTokenRecord | null> {
  if (!isValidResetTokenFormat(rawToken)) return null;
  const tokenHash = hashResetToken(rawToken);
  const result = await pool.query(
    `SELECT t.id, t.user_id, t.expires_at, t.used_at, u.email, u.name
       FROM password_reset_tokens t
       JOIN users u ON u.id = t.user_id
      WHERE t.token_hash = $1 AND u.is_active = TRUE
      LIMIT 1`,
    [tokenHash],
  );
  const row = result.rows[0];
  if (!row) return null;

  const record: ResetTokenRecord = {
    id: String(row.id),
    userId: String(row.user_id),
    email: String(row.email),
    name: String(row.name),
    expiresAt: row.expires_at as Date,
    usedAt: (row.used_at as Date | null) ?? null,
  };
  return isTokenUsable(record) ? record : null;
}

/**
 * Atomically consumes a valid reset token, sets the user's individual bcrypt
 * password hash, and marks all remaining active tokens for the user as used.
 */
export async function consumePasswordResetToken(input: {
  rawToken: string;
  newPassword: string;
}): Promise<{ userId: string; email: string } | null> {
  if (!isValidResetTokenFormat(input.rawToken)) return null;
  const tokenHash = hashResetToken(input.rawToken);
  const passwordHash = await hashPasswordAsync(input.newPassword);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const tokenRes = await client.query(
      `SELECT t.id, t.user_id, t.expires_at, t.used_at, u.email
         FROM password_reset_tokens t
         JOIN users u ON u.id = t.user_id
        WHERE t.token_hash = $1 AND u.is_active = TRUE
        FOR UPDATE OF t`,
      [tokenHash],
    );
    const row = tokenRes.rows[0];
    if (!row) {
      await client.query("ROLLBACK");
      return null;
    }

    const usable = isTokenUsable({
      expiresAt: row.expires_at as Date,
      usedAt: (row.used_at as Date | null) ?? null,
    });
    if (!usable) {
      await client.query("ROLLBACK");
      return null;
    }

    const userId = String(row.user_id);
    const email = String(row.email);

    await client.query(
      `UPDATE users
          SET password_hash = $2,
              must_change_password = FALSE,
              updated_at = now()
        WHERE id = $1`,
      [userId, passwordHash],
    );

    await client.query(
      `UPDATE password_reset_tokens
          SET used_at = now()
        WHERE user_id = $1 AND used_at IS NULL`,
      [userId],
    );

    await client.query("COMMIT");
    return { userId, email };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export function buildResetUrl(token: string, origin?: string): string {
  const base =
    origin?.replace(/\/+$/, "") ||
    process.env.NEXTAUTH_URL?.replace(/\/+$/, "") ||
    process.env.AUTH_URL?.replace(/\/+$/, "") ||
    "http://localhost:3000";
  return `${base}/reset-password?token=${encodeURIComponent(token)}`;
}
