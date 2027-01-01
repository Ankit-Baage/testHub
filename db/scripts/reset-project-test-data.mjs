/**
 * Remove project, assignment, test, run, and report data while preserving
 * organizations, organization memberships, teams, employee accounts, and auth.
 *
 * Preview: node db/scripts/reset-project-test-data.mjs
 * Apply:   node db/scripts/reset-project-test-data.mjs --apply
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(scriptDir, "../../.env.local");

function readDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL.trim();
  if (!fs.existsSync(envPath)) throw new Error("DATABASE_URL is missing and .env.local was not found.");
  const contents = fs.readFileSync(envPath, "utf8").replace(/^\uFEFF/, "");
  const match = contents.match(/^DATABASE_URL=(.*)$/m);
  if (!match) throw new Error("DATABASE_URL is missing from .env.local.");
  return match[1].trim().replace(/^['"]|['"]$/g, "");
}

const workTables = [
  "devq_cli_tokens",
  "devq_device_authorizations",
  "local_runner_tokens",
  "testing_assignment_submissions",
  "testing_assignment_reviews",
  "ci_webhook_events",
  "test_report_manual_executions",
  "test_report_runs",
  "report_reviews",
  "report_comments",
  "test_report_versions",
  "ci_webhook_configs",
  "scheduled_runs",
  "run_artifacts",
  "manual_execution_artifacts",
  "test_attempts",
  "test_results",
  "test_reports",
  "manual_test_executions",
  "ai_draft_events",
  "ai_test_case_drafts",
  "test_steps",
  "test_case_tags",
  "test_cases",
  "test_suites",
  "run_logs",
  "test_runs",
  "repo_test_run_steps",
  "repo_test_runs",
  "artifacts",
  "quality_gate_policies",
  "project_assignments",
  "assignment_registry",
  "test_assignments",
  "testing_assignments",
  "module_department_assignments",
  "activity_log",
  "environments",
  "modules",
  "projects",
];

const preservedTables = ["organizations", "organization_members", "teams", "users", "password_reset_tokens", "app_migrations"];
const connectionString = readDatabaseUrl();
const target = new URL(connectionString);
const isRemote = !/localhost|127\.0\.0\.1|::1/i.test(target.hostname);
const pool = new Pool({ connectionString, ssl: isRemote ? { rejectUnauthorized: false } : undefined });

async function tableCount(client, table) {
  const exists = await client.query("SELECT to_regclass($1) AS relation", [`public.${table}`]);
  if (!exists.rows[0]?.relation) return null;
  const result = await client.query(`SELECT count(*)::int AS count FROM public.${table}`);
  return Number(result.rows[0].count);
}

async function countTables(client, tables) {
  const counts = {};
  for (const table of tables) counts[table] = await tableCount(client, table);
  return counts;
}

async function main() {
  const client = await pool.connect();
  try {
    const workCounts = await countTables(client, workTables);
    const preservedCounts = await countTables(client, preservedTables);
    console.log(`Database target: ${target.hostname}/${target.pathname.slice(1)}`);
    console.log("Work data before reset:", JSON.stringify(workCounts));
    console.log("Preserved data before reset:", JSON.stringify(preservedCounts));

    if (!process.argv.includes("--apply")) {
      console.log("Preview only. Pass --apply to delete the listed work data.");
      return;
    }

    await client.query("BEGIN");
    await client.query("SET LOCAL lock_timeout = '5s'");
    await client.query("SET LOCAL statement_timeout = '60s'");
    for (const table of workTables) {
      if (workCounts[table] === null) continue;
      await client.query(`DELETE FROM public.${table}`);
    }
    await client.query("COMMIT");

    const remaining = await countTables(client, workTables);
    const afterPreserved = await countTables(client, preservedTables);
    console.log("Work data after reset:", JSON.stringify(remaining));
    console.log("Preserved data after reset:", JSON.stringify(afterPreserved));
    if (Object.values(remaining).some((count) => count !== null && count !== 0)) {
      throw new Error("Verification failed: some work data remains.");
    }
    if (JSON.stringify(preservedCounts) !== JSON.stringify(afterPreserved)) {
      throw new Error("Verification failed: preserved table counts changed.");
    }
    console.log("Reset complete. Organizations, employees, organization memberships, and teams were preserved.");
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch {}
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error("Project/test data reset failed:", error.message);
  process.exitCode = 1;
});
