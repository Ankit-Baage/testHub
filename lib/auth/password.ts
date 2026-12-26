import bcrypt from "bcryptjs";

const SALT_ROUNDS = 12;
const BCRYPT_HASH = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;

export function hashPassword(plain: string) {
  return bcrypt.hashSync(plain, SALT_ROUNDS);
}

export async function hashPasswordAsync(plain: string) {
  return bcrypt.hash(plain, SALT_ROUNDS);
}

export async function verifyPassword(plain: string, hash: string) {
  if (!BCRYPT_HASH.test(hash)) return false;
  return bcrypt.compare(plain, hash);
}

/**
 * The shared credential is supplied only as a bcrypt hash via protected
 * server-side environment configuration. A per-user `password_hash` column is
 * reserved for the future move to individual passwords.
 */
export function getRoleCredentialHash(role: string): string {
  // Static env access: Next.js/Turbopack can inline these at build time.
  const variable =
    role === "admin"
      ? "TESTHUB_ADMIN_PASSWORD_HASH"
      : "TESTHUB_SHARED_PASSWORD_HASH";
  const hash =
    role === "admin"
      ? process.env.TESTHUB_ADMIN_PASSWORD_HASH
      : process.env.TESTHUB_SHARED_PASSWORD_HASH;
  if (!hash || !BCRYPT_HASH.test(hash)) {
    throw new Error(`Missing or invalid bcrypt hash in ${variable}`);
  }
  return hash;
}
