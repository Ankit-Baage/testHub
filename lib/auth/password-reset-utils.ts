import crypto from "node:crypto";

export const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;

export function generateResetToken(): { token: string; tokenHash: string; expiresAt: Date } {
  const token = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashResetToken(token);
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
  return { token, tokenHash, expiresAt };
}

export function hashResetToken(token: string): string {
  return crypto.createHash("sha256").update(token.trim()).digest("hex");
}

export function isValidResetTokenFormat(token: string): boolean {
  const trimmed = token.trim();
  return /^[A-Za-z0-9_-]{32,128}$/.test(trimmed);
}

export function isTokenUsable(
  record: { expiresAt: Date; usedAt: Date | null } | null,
  now = new Date(),
): boolean {
  if (!record) return false;
  if (record.usedAt !== null) return false;
  return record.expiresAt.getTime() > now.getTime();
}

export function validateNewPassword(
  password: string,
  confirmPassword: string,
): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return `Password must be ${MAX_PASSWORD_LENGTH} characters or fewer.`;
  }
  if (password !== confirmPassword) {
    return "Passwords do not match.";
  }
  return null;
}
