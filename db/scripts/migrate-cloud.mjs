/**
 * Cloud database migration helper: applies all SQL migrations in db/migrations/
 * against the configured DATABASE_URL and ensures the default organization exists.
 *
 * Run: node db/scripts/migrate-cloud.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function readDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL.trim();

  const envPath = path.resolve(__dirname, "../../.env.local");
  if (!fs.existsSync(envPath)) {
    throw new Error("DATABASE_URL is missing and .env.local was not found.");
  }
  const contents = fs.readFileSync(envPath, "utf8").replace(/^\uFEFF/, "");
  const match = contents.match(/^DATABASE_URL=(.*)$/m);
  if (!match) {
    throw new Error("DATABASE_URL is missing from the environment and .env.local");
  }
  return match[1].trim();
}

async function main() {
  const connectionString = readDatabaseUrl();
  const isRemote = !/localhost|127\.0\.0\.1|::1/i.test(connectionString);

  const pool = new Pool({
    connectionString,
    ssl: isRemote ? { rejectUnauthorized: false } : undefined,
  });

  try {
    const migrationsDir = path.resolve(__dirname, "../migrations");
    const migrations = fs
      .readdirSync(migrationsDir)
      .filter((file) => file.endsWith(".sql"))
      .sort();

    for (const file of migrations) {
      const sql = fs
        .readFileSync(path.join(migrationsDir, file), "utf8")
        .replace(/^\uFEFF/, "");
      await pool.query(sql);
      console.log(`Applied db/migrations/${file}`);
    }

    const organizationName = process.env.TESTHUB_ORGANIZATION_NAME?.trim() || "Task Management Center Team";
    const organizationSlug = process.env.TESTHUB_ORGANIZATION_SLUG?.trim() || "testhub-team";
    await pool.query(
      `INSERT INTO organizations (name, slug, is_active)
       VALUES ($1, $2, TRUE)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, updated_at = now()`,
      [organizationName, organizationSlug],
    );
    console.log(`Organization '${organizationName}' ready.`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("Cloud migration failed:", error.message);
  process.exitCode = 1;
});

