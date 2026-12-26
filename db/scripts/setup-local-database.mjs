/**
 * Local-only helper: creates the `testhub` database, applies migrations, and
 * copies existing user identities from the configured legacy database.
 * It never prints credentials or personal data.
 *
 * Run: npm run db:setup
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TARGET_DB = "testhub";

function readDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;

  const envPath = path.resolve(__dirname, "../../.env.local");
  const contents = fs.readFileSync(envPath, "utf8").replace(/^\uFEFF/, "");
  const match = contents.match(/^DATABASE_URL=(.*)$/m);
  if (!match) {
    throw new Error("DATABASE_URL is missing from the environment and .env.local");
  }
  return match[1].trim();
}

function withDatabase(connectionString, database) {
  const url = new URL(connectionString);
  url.pathname = `/${database}`;
  return url.toString();
}

async function main() {
  const sourceUrl = readDatabaseUrl();
  const sourceDatabase = new URL(sourceUrl).pathname.replace(/^\//, "");

  const maintenance = new Pool({
    connectionString: withDatabase(sourceUrl, "postgres"),
    connectionTimeoutMillis: 5000,
  });
  try {
    const exists = await maintenance.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [TARGET_DB],
    );
    if (exists.rowCount === 0) {
      await maintenance.query(`CREATE DATABASE ${TARGET_DB}`);
      console.log(`Created database '${TARGET_DB}'.`);
    } else {
      console.log(`Database '${TARGET_DB}' already exists.`);
    }
  } finally {
    await maintenance.end();
  }

  const target = new Pool({
    connectionString: withDatabase(sourceUrl, TARGET_DB),
  });
  try {
    const migrationsDir = path.resolve(__dirname, "../migrations");
    const migrations = fs
      .readdirSync(migrationsDir)
      .filter((file) => file.endsWith(".sql"))
      .sort();
    for (const file of migrations) {
      const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8").replace(/^\uFEFF/, "");
      await target.query(sql);
      console.log(`Applied db/migrations/${file}`);
    }

    // Phase 3 uses a single implicit organization for the local team. The name
    // is configurable but no project/test data is seeded here.
    const organizationName = process.env.TESTHUB_ORGANIZATION_NAME?.trim() || "Local Team";
    const organizationSlug = process.env.TESTHUB_ORGANIZATION_SLUG?.trim() || "local-team";
    await target.query(
      `INSERT INTO organizations (name, slug, is_active)
       VALUES ($1, $2, TRUE)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, updated_at = now()`,
      [organizationName, organizationSlug],
    );

    if (sourceDatabase !== TARGET_DB) {
      const source = new Pool({ connectionString: sourceUrl });
      try {
        const users = await source.query(
          "SELECT email, name, role, is_active FROM users",
        );
        for (const user of users.rows) {
          const role = user.role === "member" ? "tester" : user.role;
          await target.query(
            `INSERT INTO users (email, name, role, is_active)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (email) DO NOTHING`,
            [user.email, user.name, role, user.is_active],
          );
        }
        console.log(`Copied ${users.rowCount} user identity/ies from '${sourceDatabase}'.`);
      } finally {
        await source.end();
      }
    }

    const memberships = await target.query(
      `WITH org AS (SELECT id FROM organizations WHERE slug = $1)
       INSERT INTO organization_members (organization_id, user_id, member_role, is_active)
       SELECT org.id, u.id, CASE WHEN u.role = 'admin' THEN 'admin' ELSE 'member' END, TRUE
       FROM org CROSS JOIN users u
       WHERE u.is_active = TRUE
       ON CONFLICT (organization_id, user_id) DO NOTHING`,
      [organizationSlug],
    );
    console.log(`Organization memberships added: ${memberships.rowCount}`);

    const summary = await target.query("SELECT count(*)::int AS n FROM users");
    console.log(`'${TARGET_DB}' is ready. Users: ${summary.rows[0].n}`);
  } finally {
    await target.end();
  }
}

main().catch((error) => {
  console.error(`Database setup failed: ${error.message}`);
  process.exitCode = 1;
});
