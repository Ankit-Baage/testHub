/**
 * Creates or updates the organization-wide Admin account.
 *
 * Reads TESTHUB_SUPER_ADMIN_PASSWORD from the environment and stores only a
 * bcrypt hash in users.password_hash. Never pass the password as a CLI arg.
 */
import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import bcrypt from "bcryptjs";

function readDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL.trim();
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) throw new Error("DATABASE_URL is missing and .env.local was not found.");
  const contents = fs.readFileSync(envPath, "utf8").replace(/^\uFEFF/, "");
  const match = contents.match(/^DATABASE_URL=(.*)$/m);
  if (!match) throw new Error("DATABASE_URL is missing from .env.local.");
  return match[1].trim();
}

async function main() {
  const password = process.env.TESTHUB_SUPER_ADMIN_PASSWORD;
  if (!password) throw new Error("Set TESTHUB_SUPER_ADMIN_PASSWORD for this command.");
  const passwordHash = await bcrypt.hash(password, 12);
  const databaseUrl = readDatabaseUrl();
  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: /localhost|127\.0\.0\.1|::1/i.test(databaseUrl)
      ? undefined
      : { rejectUnauthorized: false },
  });

  try {
    const result = await pool.query(
      `INSERT INTO users (email, name, role, is_active, password_hash, designation)
       VALUES ('super.admin@mobigarage.com', 'Super Admin', 'admin', TRUE, $1, 'Admin')
       ON CONFLICT (email) DO UPDATE
         SET role = 'admin',
             is_active = TRUE,
             password_hash = EXCLUDED.password_hash,
             designation = 'Admin',
             updated_at = now()
       RETURNING id`,
      [passwordHash],
    );

    await pool.query(
      `INSERT INTO organization_members (organization_id, user_id, member_role, is_active)
       SELECT id, $1, 'admin', TRUE FROM organizations WHERE is_active = TRUE
       ON CONFLICT (organization_id, user_id) DO UPDATE
         SET member_role = 'admin', is_active = TRUE, updated_at = now()`,
      [result.rows[0].id],
    );
    console.log(`Organization Admin account provisioned (user id ${result.rows[0].id}).`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(`Admin provisioning failed: ${error.message}`);
  process.exitCode = 1;
});
