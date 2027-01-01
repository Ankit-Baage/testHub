/** Apply exactly one SQL migration from db/migrations to DATABASE_URL. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";

const directory = path.dirname(fileURLToPath(import.meta.url));
const file = process.argv[2] ?? "";
if (!/^\d{3}_[a-z0-9_-]+\.sql$/.test(file)) {
  throw new Error("Pass one migration filename, for example 026_devq_cli_shares.sql.");
}

function databaseUrl() {
  if (process.env.DATABASE_URL?.trim()) return process.env.DATABASE_URL.trim();
  const envPath = path.resolve(directory, "../../.env.local");
  if (!fs.existsSync(envPath)) throw new Error("DATABASE_URL is missing and .env.local was not found.");
  const contents = fs.readFileSync(envPath, "utf8").replace(/^\uFEFF/, "");
  const match = contents.match(/^DATABASE_URL=(.*)$/m);
  if (!match?.[1]?.trim()) throw new Error("DATABASE_URL is missing from .env.local.");
  return match[1].trim();
}

const migrationPath = path.resolve(directory, "../migrations", file);
if (!fs.existsSync(migrationPath)) throw new Error(`Migration not found: ${file}`);
const url = databaseUrl();
const remote = !/localhost|127\.0\.0\.1|::1/i.test(url);
const pool = new Pool({ connectionString: url, ssl: remote ? { rejectUnauthorized: false } : undefined });

try {
  const sql = fs.readFileSync(migrationPath, "utf8").replace(/^\uFEFF/, "");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(sql);
    await client.query("COMMIT");
    console.log(`Applied db/migrations/${file}.`);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
} finally {
  await pool.end();
}
