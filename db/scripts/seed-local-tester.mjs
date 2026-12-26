/**
 * Development-only helper: adds one clearly non-production tester identity
 * so the tester role can be exercised locally. Not a real team member.
 *
 * Run: npm run seed:local-tester
 */
import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";

function readDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const envPath = path.resolve(process.cwd(), ".env.local");
  const match = fs.readFileSync(envPath, "utf8").match(/^DATABASE_URL=(.*)$/m);
  if (!match) throw new Error("DATABASE_URL is missing");
  return match[1].trim();
}

async function main() {
  const pool = new Pool({ connectionString: readDatabaseUrl() });
  try {
    const result = await pool.query(
      `INSERT INTO users (email, name, role, is_active)
       VALUES ('tester.local@example.invalid', 'Local Development Tester', 'tester', true)
       ON CONFLICT (email) DO NOTHING`,
    );
    console.log(`Local tester identity ready (inserted: ${result.rowCount}).`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(`Seed failed: ${error.message}`);
  process.exitCode = 1;
});
