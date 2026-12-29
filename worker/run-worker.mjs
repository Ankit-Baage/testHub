/**
 * DevCrew run worker (separate process).
 * - Pulls jobs from BullMQ/Redis
 * - Executes an allowlisted command configured on the run record
 * - Persists status/logs/artifacts in PostgreSQL
 *
 * Run: npm run worker
 */
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import dotenv from "dotenv";
import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";
import { Pool } from "pg";
import {
  computeNextRunAt,
  findAllowedCommand,
  parseAllowedCommands,
  parseSchedulePollMs,
} from "./schedule-functions.mjs";
import { resolveAllowedLocalPath } from "./local-paths.mjs";
import {
  collectReportArtifacts,
  formatRunReportMarkdown,
} from "./run-report-helpers.mjs";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
dotenv.config();

const RUN_QUEUE_NAME = "testhub-runs";
const REDIS_URL = process.env.REDIS_URL?.trim();
const DATABASE_URL = process.env.DATABASE_URL?.trim();
const POLL_CANCEL_MS = 2000;
const SCHEDULE_POLL_MS = parseSchedulePollMs(process.env.TESTHUB_SCHEDULE_POLL_MS);
const SCHEDULE_BATCH_SIZE = 10;

if (!REDIS_URL) throw new Error("REDIS_URL is required.");
if (!DATABASE_URL) throw new Error("DATABASE_URL is required.");

const pool = new Pool({ connectionString: DATABASE_URL });
const connection = new IORedis(REDIS_URL, { maxRetriesPerRequest: null });
const queue = new Queue(RUN_QUEUE_NAME, { connection });

async function appendLog(runId, seq, level, message) {
  const text = String(message ?? "");
  if (!text) return seq;
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  for (const line of lines) {
    if (line === "") continue;
    seq += 1;
    await pool.query(
      `INSERT INTO run_logs (run_id, seq, level, message) VALUES ($1, $2, $3, $4)
       ON CONFLICT (run_id, seq) DO NOTHING`,
      [runId, seq, level, line.slice(0, 8000)],
    );
  }
  return seq;
}

async function getRun(runId) {
  const result = await pool.query(
    `SELECT id, status, command, working_directory, cancel_requested_at FROM test_runs WHERE id = $1`,
    [runId],
  );
  return result.rows[0] ?? null;
}

async function markRunning(runId) {
  const result = await pool.query(
    `UPDATE test_runs
        SET status='RUNNING', started_at=COALESCE(started_at, now()), updated_at=now()
      WHERE id=$1 AND status IN ('QUEUED','PENDING')
      RETURNING id`,
    [runId],
  );
  return (result.rowCount ?? 0) > 0;
}

async function finishRun(runId, fields) {
  await pool.query(
    `UPDATE test_runs
        SET status=$2, summary=$3, error_summary=$4, finished_at=now(), updated_at=now(),
            cancelled_at = CASE WHEN $2='CANCELLED' THEN COALESCE(cancelled_at, now()) ELSE cancelled_at END
      WHERE id=$1`,
    [runId, fields.status, fields.summary ?? "", fields.errorSummary ?? ""],
  );
}

async function saveLogArtifact(runId, logText) {
  const uploadsDir = path.resolve(process.cwd(), "data", "uploads");
  fs.mkdirSync(uploadsDir, { recursive: true });
  const fileName = `run-${runId}-${Date.now()}.log`;
  const storagePath = path.join("data", "uploads", fileName);
  const absolute = path.join(process.cwd(), storagePath);
  fs.writeFileSync(absolute, logText, "utf8");
  const stat = fs.statSync(absolute);

  const runRes = await pool.query(
    `SELECT COALESCE(triggered_by, (SELECT id FROM users WHERE role='admin' ORDER BY id ASC LIMIT 1)) AS uid FROM test_runs WHERE id=$1`,
    [runId],
  );
  const uploadedBy = runRes.rows[0]?.uid;
  if (!uploadedBy) return;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const artifact = await client.query(
      `INSERT INTO artifacts (storage_path, original_name, mime_type, size_bytes, uploaded_by)
       VALUES ($1,$2,'text/plain',$3,$4)
       RETURNING id`,
      [storagePath, `run-${runId}.log`, stat.size, uploadedBy],
    );
    const artifactId = Number(artifact.rows[0].id);
    await client.query(
      `INSERT INTO run_artifacts (run_id, artifact_id, kind) VALUES ($1,$2,'log') ON CONFLICT DO NOTHING`,
      [runId, artifactId],
    );
    await client.query(`UPDATE test_runs SET log_storage_path=$2, updated_at=now() WHERE id=$1`, [runId, storagePath]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

function resolveWorkingDirectory(run) {
  const wd = String(run.working_directory ?? "").trim();
  if (!wd) return process.cwd();
  const resolved = path.resolve(process.cwd(), wd);
  const root = path.resolve(process.cwd());
  if (!resolved.startsWith(root)) return process.cwd();
  return resolved;
}

async function runCommand(runId, run) {
  let seq = 0;
  let output = "";
  const maxOutput = 500000; // keep memory bounded
  const append = async (level, chunk) => {
    const text = String(chunk ?? "");
    if (!text) return;
    output += text;
    if (output.length > maxOutput) output = output.slice(output.length - maxOutput);
    seq = await appendLog(runId, seq, level, text);
  };

  await append("info", `[worker] Starting run #${runId}`);
  await append("info", `[worker] Command: ${run.command}`);

  const cwd = resolveWorkingDirectory(run);
  await append("info", `[worker] Working directory: ${cwd}`);

  const child = spawn(run.command, {
    cwd,
    shell: true,
    windowsHide: true,
    env: { ...process.env },
  });

  let cancelled = false;
  const cancelTimer = setInterval(async () => {
    try {
      const current = await getRun(runId);
      if (current?.cancel_requested_at && !cancelled) {
        cancelled = true;
        await append("warn", "[worker] Cancel requested. Terminating process...");
        child.kill("SIGTERM");
        setTimeout(() => {
          if (!child.killed) {
            try { child.kill("SIGKILL"); } catch { /* ignore */ }
          }
        }, 5000);
      }
    } catch {
      // ignore polling errors
    }
  }, POLL_CANCEL_MS);

  child.stdout.on("data", (d) => { void append("info", d.toString()); });
  child.stderr.on("data", (d) => { void append("error", d.toString()); });

  const exitCode = await new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", (code) => resolve(code ?? 1));
  }).finally(() => clearInterval(cancelTimer));

  const finalState = await getRun(runId);
  if (cancelled || finalState?.cancel_requested_at) {
    await append("warn", `[worker] Run cancelled (exit code ${String(exitCode)}).`);
    await finishRun(runId, { status: "CANCELLED", summary: "Run cancelled by admin.", errorSummary: "" });
  } else if (exitCode === 0) {
    await append("info", "[worker] Command completed successfully.");
    await finishRun(runId, { status: "COMPLETED", summary: "Command exited with code 0.", errorSummary: "" });
  } else {
    await append("error", `[worker] Command failed with exit code ${String(exitCode)}.`);
    await finishRun(runId, { status: "FAILED", summary: `Command exited with code ${String(exitCode)}.`, errorSummary: `Exit code ${String(exitCode)}` });
  }

  try {
    await saveLogArtifact(runId, output || `[worker] No output captured for run #${runId}\n`);
  } catch (error) {
    await appendLog(runId, seq + 1, "error", `[worker] Failed to save log artifact: ${error instanceof Error ? error.message : String(error)}`);
  }
}

async function recordWorkerActivity(actorId, entityType, entityId, action, details) {
  await pool.query(
    `INSERT INTO activity_log (actor_id, entity_type, entity_id, action, details)
     VALUES ($1,$2,$3,$4,$5::jsonb)`,
    [actorId, entityType, entityId, action, JSON.stringify(details)],
  );
}

/**
 * Local scheduler tick. Due schedules are claimed with a conditional UPDATE so
 * multiple worker processes cannot enqueue the same occurrence twice.
 */
async function processDueSchedules() {
  const result = await pool.query(
    `SELECT id, project_id, name, command_label, command, working_directory,
            environment_name, interval_minutes, next_run_at, created_by
       FROM scheduled_runs
      WHERE is_enabled = TRUE AND next_run_at <= now()
      ORDER BY next_run_at ASC, id ASC
      LIMIT $1`,
    [SCHEDULE_BATCH_SIZE],
  );

  const allowedCommands = parseAllowedCommands(process.env.TESTHUB_ALLOWED_RUN_COMMANDS);
  for (const schedule of result.rows) {
    const scheduleId = Number(schedule.id);
    let runId = null;
    try {
      const nextRun = computeNextRunAt(new Date(), Number(schedule.interval_minutes));
      const claimed = await pool.query(
        `UPDATE scheduled_runs
            SET next_run_at=$2, updated_at=now()
          WHERE id=$1 AND is_enabled=TRUE AND next_run_at=$3
          RETURNING id`,
        [scheduleId, nextRun, schedule.next_run_at],
      );
      if ((claimed.rowCount ?? 0) === 0) continue;

      const directory = String(schedule.working_directory ?? "");
      if (!findAllowedCommand(allowedCommands, String(schedule.command), directory)) {
        await pool.query(
          `UPDATE scheduled_runs SET is_enabled=FALSE, last_error=$2, updated_at=now() WHERE id=$1`,
          [scheduleId, "Command is no longer in TESTHUB_ALLOWED_RUN_COMMANDS; schedule disabled."],
        );
        console.warn(`[scheduler] schedule ${scheduleId} disabled: command no longer allowlisted`);
        continue;
      }

      const runRes = await pool.query(
        `INSERT INTO test_runs
          (project_id, source, status, trigger, triggered_by, name, command_label,
           command, working_directory, environment_name, scheduled_run_id)
         VALUES ($1,'AUTOMATED','QUEUED','SCHEDULED',$2,$3,$4,$5,$6,$7,$8)
         RETURNING id`,
        [
          schedule.project_id,
          schedule.created_by,
          String(schedule.name ?? ""),
          String(schedule.command_label ?? ""),
          String(schedule.command),
          directory,
          String(schedule.environment_name ?? ""),
          scheduleId,
        ],
      );
      runId = Number(runRes.rows[0].id);
      await queue.add("run", { runId }, {
        jobId: `run-${runId}`,
        removeOnComplete: 1000,
        removeOnFail: 1000,
      });

      await pool.query(
        `UPDATE scheduled_runs SET last_run_at=now(), last_run_id=$2, last_error='', updated_at=now() WHERE id=$1`,
        [scheduleId, runId],
      );
      await recordWorkerActivity(
        schedule.created_by,
        "scheduled_run",
        scheduleId,
        "scheduled_run.enqueued",
        { runId, projectId: Number(schedule.project_id) },
      );
      console.log(`[scheduler] schedule ${scheduleId} queued run #${runId}`);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      if (runId !== null) {
        await pool.query(
          `UPDATE test_runs SET status='FAILED', error_summary=$2, finished_at=now(), updated_at=now()
            WHERE id=$1 AND status='QUEUED'`,
          [runId, `Scheduler enqueue failed: ${detail}`],
        ).catch(() => {});
      }
      await pool.query(
        `UPDATE scheduled_runs SET last_error=$2, updated_at=now() WHERE id=$1`,
        [scheduleId, detail.slice(0, 2000)],
      ).catch(() => {});
      console.error(`[scheduler] schedule ${scheduleId} failed`, error);
    }
  }
}

let scheduleTimer = null;
function startScheduler() {
  if (scheduleTimer) return;
  void processDueSchedules().catch((error) => console.error("[scheduler] initial tick failed", error));
  scheduleTimer = setInterval(() => {
    void processDueSchedules().catch((error) => console.error("[scheduler] tick failed", error));
  }, SCHEDULE_POLL_MS);
  console.log(`[scheduler] polling every ${SCHEDULE_POLL_MS}ms`);
}


const REPO_RUN_QUEUE_NAME = "testhub-repo-runs";
const REPO_STEP_TIMEOUT_MS = 15 * 60 * 1000;
const REPO_TOTAL_TIMEOUT_MS = 30 * 60 * 1000;
const REPO_MAX_LOG_CHARS = 120000;

function sanitizeSecretText(text) {
  const token = process.env.TESTHUB_GIT_HTTP_TOKEN?.trim();
  let out = String(text ?? "");
  if (token) out = out.split(token).join("[REDACTED]");
  out = out.replace(/AUTHORIZATION:\s*basic\s+[A-Za-z0-9+/=]+/gi, "AUTHORIZATION: basic [REDACTED]");
  out = out.replace(/https:\/\/[^@\s]+@/gi, "https://[REDACTED]@");
  return out;
}
function capText(text, max = REPO_MAX_LOG_CHARS) {
  const s = String(text ?? "");
  return s.length > max ? s.slice(s.length - max) : s;
}
function gitAuthArgs(repoUrl) {
  if (!String(repoUrl).startsWith("https://")) return [];
  const token = process.env.TESTHUB_GIT_HTTP_TOKEN?.trim();
  if (!token) return [];
  const username = process.env.TESTHUB_GIT_HTTP_USERNAME?.trim() || "x-access-token";
  const basic = Buffer.from(`${username}:${token}`, "utf8").toString("base64");
  return ["-c", `http.extraHeader=AUTHORIZATION: basic ${basic}`];
}
function gitEnv() {
  const gitPath = resolveGitBinary();
  const gitDirectory = path.dirname(gitPath);
  return {
    ...process.env,
    PATH: `${gitDirectory}${path.delimiter}${process.env.PATH ?? ""}`,
    GIT_TERMINAL_PROMPT: "0",
    GCM_INTERACTIVE: "Never",
  };
}
function resolveGitBinary() {
  const configured = process.env.TESTHUB_GIT_BIN?.trim();
  if (configured) return configured;
  if (process.platform === "win32") {
    const pathEntries = (process.env.PATH ?? "").split(path.delimiter).filter(Boolean);
    const onPath = pathEntries
      .map((directory) => path.join(directory, "git.exe"))
      .find((candidate) => fs.existsSync(candidate));
    if (onPath) return onPath;
    const candidates = [
      "C:\\Program Files\\Git\\cmd\\git.exe",
      "C:\\Program Files\\Git\\bin\\git.exe",
    ];
    const installed = candidates.find((candidate) => fs.existsSync(candidate));
    if (installed) return installed;
  }
  return "git";
}
function repoWorkspacePath(runId) {
  return path.resolve(process.cwd(), "data", "workspaces", "repo-runs", String(runId));
}
async function getRepoRun(runId) {
  const r = await pool.query(
    `SELECT r.*, m.name AS module_name, m.code AS module_code
       FROM repo_test_runs r LEFT JOIN modules m ON m.id=r.module_id AND m.project_id=r.project_id
      WHERE r.id=$1`,
    [runId],
  );
  return r.rows[0] ?? null;
}
async function updateRepoRun(runId, fields) {
  const keys = Object.keys(fields);
  if (keys.length === 0) return;
  const sets = keys.map((k, i) => `${k}=$${i + 2}`);
  await pool.query(`UPDATE repo_test_runs SET ${sets.join(", ")}, updated_at=now() WHERE id=$1`, [runId, ...keys.map(k => fields[k])]);
}
async function getRepoSteps(runId) {
  const r = await pool.query(`SELECT * FROM repo_test_run_steps WHERE run_id=$1 ORDER BY step_order ASC`, [runId]);
  return r.rows;
}
async function updateRepoStep(stepId, fields) {
  const keys = Object.keys(fields);
  if (keys.length === 0) return;
  const sets = keys.map((k, i) => `${k}=$${i + 2}`);
  await pool.query(`UPDATE repo_test_run_steps SET ${sets.join(", ")}, updated_at=now() WHERE id=$1`, [stepId, ...keys.map(k => fields[k])]);
}
async function appendRepoStepLog(stepId, chunk, current) {
  const next = capText(String(current ?? "") + String(chunk ?? ""));
  await pool.query(`UPDATE repo_test_run_steps SET log_text=$2, updated_at=now() WHERE id=$1`, [stepId, next]);
  return next;
}
async function markRepoRunRunning(runId) {
  const r = await pool.query(
    `UPDATE repo_test_runs SET status='RUNNING', started_at=COALESCE(started_at, now()), updated_at=now()
      WHERE id=$1 AND status='QUEUED' RETURNING id`, [runId]);
  return (r.rowCount ?? 0) > 0;
}
async function saveRepoLogArtifact(runId, logText) {
  const uploadsDir = path.resolve(process.cwd(), "data", "uploads");
  fs.mkdirSync(uploadsDir, { recursive: true });
  const fileName = `repo-run-${runId}-${Date.now()}.log`;
  const storagePath = path.join("data", "uploads", fileName);
  fs.writeFileSync(path.join(process.cwd(), storagePath), logText, "utf8");
  await updateRepoRun(runId, { log_storage_path: storagePath });
}

function reportDirFor(runId) {
  return path.resolve(process.cwd(), "data", "reports", "runs", String(runId));
}

async function writeRunReport(run, workdir, finalStatus, finalSummary, finalError) {
  const runId = Number(run.id);
  const reportDir = reportDirFor(runId);
  const relativeReportDir = path.join("data", "reports", "runs", String(runId)).replace(/\\/g, "/");
  fs.mkdirSync(path.join(reportDir, "steps"), { recursive: true });

  const steps = await getRepoSteps(runId);
  const stepSummaries = [];
  for (const step of steps) {
    const logFile = `steps/${String(step.step_order).padStart(2, "0")}-${step.key}.log`;
    const logText = sanitizeSecretText(String(step.log_text ?? ""));
    fs.writeFileSync(path.join(reportDir, logFile), logText || "[worker] No logs captured for this step.\n", "utf8");
    await updateRepoStep(step.id, { log_storage_path: `${relativeReportDir}/${logFile}` });
    stepSummaries.push({
      stepOrder: Number(step.step_order),
      key: String(step.key),
      label: String(step.label),
      status: String(step.status),
      summary: String(step.summary ?? ""),
      skipReason: String(step.skip_reason ?? ""),
      durationMs: step.duration_ms === null || step.duration_ms === undefined ? null : Number(step.duration_ms),
      logFile,
    });
  }

  const artifacts = collectReportArtifacts(workdir, reportDir);
  const counts = artifacts.map((a) => a.counts).find(Boolean) ?? null;
  const summaryObj = {
    runId,
    sourceType: String(run.source_type ?? "GIT"),
    source: String(run.source_type === "LOCAL" ? (run.local_path || run.repo_url_display) : run.repo_url_display),
    branch: String(run.branch ?? ""),
    status: finalStatus,
    summary: finalSummary,
    errorSummary: finalError,
    totalDurationMs: run.total_duration_ms === null || run.total_duration_ms === undefined ? null : Number(run.total_duration_ms),
    generatedAt: new Date().toISOString(),
    steps: stepSummaries,
    testCounts: counts,
    artifacts: artifacts.map((a) => a.relativePath),
  };

  fs.writeFileSync(path.join(reportDir, "summary.json"), `${JSON.stringify(summaryObj, null, 2)}\n`, "utf8");
  fs.writeFileSync(path.join(reportDir, "report.md"), formatRunReportMarkdown(summaryObj), "utf8");

  await updateRepoRun(runId, {
    report_dir: relativeReportDir,
    report_generated_at: new Date(),
    test_results_source: counts?.source ?? "",
    tests_total: counts ? counts.total : null,
    tests_passed: counts ? counts.passed : null,
    tests_failed: counts ? counts.failed : null,
    tests_skipped: counts ? counts.skipped : null,
  });
}

function planInstall(files) {
  if (!files.includes("package.json")) return null;
  const hasLock = files.includes("package-lock.json") || files.includes("npm-shrinkwrap.json");
  return hasLock
    ? { label: "Install dependencies (npm ci)", command: "npm ci --no-audit --no-fund" }
    : { label: "Install dependencies (npm install)", command: "npm install --no-audit --no-fund" };
}
function planMinimumGate(files, scripts) {
  if (!files.includes("package.json")) return { commands: [], skipReason: "No package.json found; Node minimum gate not applicable." };
  if (typeof scripts["gate:minimum"] === "string" && scripts["gate:minimum"].trim()) return { commands: [{ label: "Repo gate:minimum", command: "npm run gate:minimum" }] };
  if (typeof scripts["gate:static"] === "string" && scripts["gate:static"].trim()) return { commands: [{ label: "Repo gate:static", command: "npm run gate:static" }] };
  const commands = [];
  if (typeof scripts.lint === "string" && scripts.lint.trim()) commands.push({ label: "Lint", command: "npm run lint" });
  if (typeof scripts.typecheck === "string" && scripts.typecheck.trim()) commands.push({ label: "Typecheck", command: "npm run typecheck" });
  if (typeof scripts.build === "string" && scripts.build.trim()) commands.push({ label: "Build", command: "npm run build" });
  commands.push({ label: "Production dependency audit", command: "npm audit --omit=dev --audit-level=high" });
  return { commands };
}
function findModuleTestTarget(workdir, moduleCode) {
  const slug = String(moduleCode ?? "").trim().toLowerCase().replace(/[^a-z0-9._-]+/g, "-");
  if (!slug) return null;
  const extensions = ["ts", "tsx", "js", "jsx"];
  const candidates = [
    `tests/${slug}`,
    ...extensions.flatMap((extension) => [`tests/${slug}.test.${extension}`, `tests/${slug}.spec.${extension}`, `tests/${slug}.${extension}`]),
    `src/tests/${slug}`,
    ...extensions.flatMap((extension) => [`src/tests/${slug}.test.${extension}`, `src/tests/${slug}.spec.${extension}`, `src/tests/${slug}.${extension}`]),
  ];
  return candidates.find((candidate) => fs.existsSync(path.join(workdir, candidate))) ?? null;
}
function planRepoTest(scripts, moduleCode = "", workdir = "") {
  const test = scripts.test;
  if (typeof test === "string" && test.trim()) {
    const normalized = test.trim().toLowerCase();
    if (normalized.includes("no test specified") && normalized.includes("exit 1")) return { command: null, skipReason: "No test found" };
    let target = "";
    if (moduleCode) {
      target = findModuleTestTarget(workdir, moduleCode) ?? "";
      if (!target) {
        const slug = String(moduleCode).trim().toLowerCase().replace(/[^a-z0-9._-]+/g, "-");
        return { command: null, skipReason: `No ${moduleCode} test found. Add a test file or folder under tests/${slug}.` };
      }
    }
    const isCreateReactApp = normalized.includes("react-scripts test");
    const targetArg = target ? ` ${target}` : "";
    return {
      command: {
        label: moduleCode ? `Module ${moduleCode} tests` : isCreateReactApp ? "npm test (CI, no watch)" : "npm test",
        command: isCreateReactApp ? `npm run test -- --watchAll=false${targetArg}` : `npm run test${target ? ` -- ${target}` : ""}`,
        env: { CI: "true" },
      },
    };
  }
  return { command: null, skipReason: "No test found" };
}

function runSpawn(args, options) {
  const { cwd, env, timeoutMs, onData, shouldCancel } = options;
  return new Promise((resolve) => {
    const child = spawn(args[0], args.slice(1), {
      cwd,
      env: env || process.env,
      shell: false,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let done = false;
    let timedOut = false;
    let cancelled = false;
    const finish = (result) => { if (done) return; done = true; clearInterval(cancelPoll); clearTimeout(timer); resolve(result); };
    const killTree = () => {
      try { child.kill("SIGTERM"); } catch {}
      setTimeout(() => { try { if (!child.killed) child.kill("SIGKILL"); } catch {} }, 5000);
    };
    const timer = setTimeout(() => { timedOut = true; onData?.(`\n[worker] Step timed out after ${Math.round(timeoutMs/1000)}s.\n`); killTree(); }, timeoutMs);
    const cancelPoll = setInterval(async () => {
      if (done || cancelled) return;
      try {
        if (await shouldCancel?.()) { cancelled = true; onData?.("\n[worker] Cancel requested. Terminating step...\n"); killTree(); }
      } catch {}
    }, 2000);
    child.stdout.on("data", (d) => onData?.(String(d)));
    child.stderr.on("data", (d) => onData?.(String(d)));
    child.on("error", (err) => finish({ code: 127, timedOut, cancelled, error: err.message }));
    child.on("close", (code) => finish({ code: code ?? 1, timedOut, cancelled, error: null }));
  });
}

async function runShellCommand(command, options) {
  // Use shell for npm commands (cross-platform); command comes from our plan, not user UI.
  const { cwd, env, timeoutMs, onData, shouldCancel } = options;
  return new Promise((resolve) => {
    const child = spawn(command, {
      cwd,
      env: env || process.env,
      shell: true,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let done = false;
    let timedOut = false;
    let cancelled = false;
    const finish = (result) => { if (done) return; done = true; clearInterval(cancelPoll); clearTimeout(timer); resolve(result); };
    const killTree = () => {
      try { child.kill("SIGTERM"); } catch {}
      setTimeout(() => { try { if (!child.killed) child.kill("SIGKILL"); } catch {} }, 5000);
    };
    const timer = setTimeout(() => { timedOut = true; onData?.(`\n[worker] Step timed out after ${Math.round(timeoutMs/1000)}s.\n`); killTree(); }, timeoutMs);
    const cancelPoll = setInterval(async () => {
      if (done || cancelled) return;
      try {
        if (await shouldCancel?.()) { cancelled = true; onData?.("\n[worker] Cancel requested. Terminating step...\n"); killTree(); }
      } catch {}
    }, 2000);
    child.stdout.on("data", (d) => onData?.(String(d)));
    child.stderr.on("data", (d) => onData?.(String(d)));
    child.on("error", (err) => finish({ code: 127, timedOut, cancelled, error: err.message }));
    child.on("close", (code) => finish({ code: code ?? 1, timedOut, cancelled, error: null }));
  });
}

async function isRepoRunCancelled(runId) {
  const r = await pool.query(`SELECT cancel_requested_at, status FROM repo_test_runs WHERE id=$1`, [runId]);
  const row = r.rows[0];
  return !!row?.cancel_requested_at || row?.status === "CANCELLED";
}

async function executeRepoRun(repoRunId) {
  const run = await getRepoRun(repoRunId);
  if (!run) return;
  if (run.status === "CANCELLED") return;
  if (run.cancel_requested_at) {
    await updateRepoRun(repoRunId, { status: "CANCELLED", summary: "Run cancelled before start.", finished_at: new Date(), cancelled_at: new Date() });
    return;
  }
  const claimed = await markRepoRunRunning(repoRunId);
  if (!claimed) return;

  const startedAt = Date.now();
  const isLocal = String(run.source_type ?? "GIT") === "LOCAL";
  const workspace = repoWorkspacePath(repoRunId);
  const workdir = isLocal ? String(run.local_path ?? "") : workspace;
  const steps = await getRepoSteps(repoRunId);
  const byKey = Object.fromEntries(steps.map(s => [s.key, s]));
  let combined = "";
  const appendCombined = (line) => { combined = capText(combined + line); };
  const stepDeadline = () => REPO_STEP_TIMEOUT_MS;
  const totalExceeded = () => (Date.now() - startedAt) > REPO_TOTAL_TIMEOUT_MS;

  const finalize = async (status, summary, errorSummary = "") => {
    const durationMs = Date.now() - startedAt;
    await updateRepoRun(repoRunId, {
      status,
      summary,
      error_summary: errorSummary,
      finished_at: new Date(),
      total_duration_ms: durationMs,
      cancelled_at: status === "CANCELLED" ? new Date() : null,
    });
    const safeSummary = sanitizeSecretText(summary);
    const safeError = sanitizeSecretText(errorSummary);
    try { await saveRepoLogArtifact(repoRunId, combined || `[worker] No output captured for repo run #${repoRunId}\n`); } catch {}
    try {
      await writeRunReport(
        { ...run, total_duration_ms: durationMs },
        workdir,
        status,
        safeSummary,
        safeError,
      );
    } catch (reportError) {
      appendCombined(`\n[worker] Could not write run report folder: ${sanitizeSecretText(String(reportError?.message || reportError))}\n`);
    }
    if (!isLocal) {
      try { fs.rmSync(workspace, { recursive: true, force: true }); } catch {}
    }
  };

  const markStep = async (key, patch) => {
    const step = byKey[key];
    if (!step) return;
    await updateRepoStep(step.id, patch);
    Object.assign(step, patch);
  };

  const startStep = async (key) => {
    await markStep(key, { status: "RUNNING", started_at: new Date(), summary: "", skip_reason: "" });
  };
  const finishStep = async (key, status, summary, extra = {}) => {
    const step = byKey[key];
    const started = step?.started_at ? new Date(step.started_at).getTime() : Date.now();
    const duration = Math.max(0, Date.now() - started);
    await markStep(key, { status, summary, finished_at: new Date(), duration_ms: duration, ...extra });
  };
  const skipStep = async (key, reason) => {
    const step = byKey[key];
    const started = step?.started_at ? new Date(step.started_at).getTime() : null;
    const duration = started ? Math.max(0, Date.now() - started) : 0;
    await markStep(key, { status: "SKIPPED", summary: reason, skip_reason: reason, finished_at: new Date(), duration_ms: duration });
  };

  const runStepCommand = async (key, command, args, opts = {}) => {
    const step = byKey[key];
    let log = String(step?.log_text ?? "");
    const onData = async (chunk) => {
      const safe = sanitizeSecretText(chunk);
      appendCombined(safe);
      log = capText(log + safe);
      try { await appendRepoStepLog(step.id, "", log); } catch {}
    };
    await onData(`$ ${opts.displayCommand || [command, ...args].join(" ")}\n`);
    const result = await runSpawn([command, ...args], {
      cwd: opts.cwd || workdir,
      env: opts.env || gitEnv(),
      timeoutMs: opts.timeoutMs || stepDeadline(),
      onData: (chunk) => { void onData(chunk); },
      shouldCancel: () => isRepoRunCancelled(repoRunId),
    });
    return { ...result, log };
  };

  const runStepShell = async (key, command, opts = {}) => {
    const step = byKey[key];
    let log = String(step?.log_text ?? "");
    const onData = async (chunk) => {
      const safe = sanitizeSecretText(chunk);
      appendCombined(safe);
      log = capText(log + safe);
      try { await appendRepoStepLog(step.id, "", log); } catch {}
    };
    await onData(`$ ${command}\n`);
    const result = await runShellCommand(command, {
      cwd: opts.cwd || workdir,
      env: { ...process.env, ...(opts.env || {}) },
      timeoutMs: opts.timeoutMs || stepDeadline(),
      onData: (chunk) => { void onData(chunk); },
      shouldCancel: () => isRepoRunCancelled(repoRunId),
    });
    return { ...result, log };
  };

  try {
    if (!isLocal) {
      fs.mkdirSync(path.dirname(workspace), { recursive: true });
      fs.rmSync(workspace, { recursive: true, force: true });
      fs.mkdirSync(workspace, { recursive: true });
    }

    // STEP 1: clone (GIT) or verify local folder (LOCAL, current working tree as-is)
    await startStep("clone");
    if (await isRepoRunCancelled(repoRunId) || totalExceeded()) {
      await finishStep("clone", "CANCELLED", totalExceeded() ? "Run timed out." : "Run cancelled.");
      for (const k of ["install","minimum_gate","repo_tests"]) await skipStep(k, "Skipped because run was cancelled.");
      await finalize("CANCELLED", totalExceeded() ? "Run timed out (30 min limit)." : "Run cancelled by user.");
      return;
    }
    if (isLocal) {
      try {
        const verified = resolveAllowedLocalPath(String(run.local_path ?? ""));
        const step = byKey.clone;
        const message = `[worker] Using local folder as-is: ${verified.displayPath}\n[worker] Source folder is never modified or deleted.\n`;
        await appendRepoStepLog(step.id, "", sanitizeSecretText(String(step.log_text ?? "") + message));
        await finishStep("clone", "PASSED", `Verified allowed local folder: ${verified.displayPath}.`);
      } catch (error) {
        const reason = sanitizeSecretText(error instanceof Error ? error.message : String(error));
        await finishStep("clone", "FAILED", "Local folder verification failed.");
        for (const k of ["install","minimum_gate","repo_tests"]) await skipStep(k, "Skipped because local folder verification failed.");
        await finalize("FAILED", "Local folder verification failed.", reason);
        return;
      }
    } else {
      const args = [...gitAuthArgs(run.repo_url), "clone", "--depth", "1", "--single-branch", "--branch", String(run.branch), String(run.repo_url), "."];
      const display = `git clone --depth 1 --single-branch --branch ${run.branch} ${run.repo_url_display} .`;
      const r = await runStepCommand("clone", resolveGitBinary(), args, { cwd: workspace, env: gitEnv(), displayCommand: display });
      if (r.cancelled || await isRepoRunCancelled(repoRunId)) {
        await finishStep("clone", "CANCELLED", "Clone cancelled.");
        for (const k of ["install","minimum_gate","repo_tests"]) await skipStep(k, "Skipped because run was cancelled.");
        await finalize("CANCELLED", "Run cancelled by user.");
        return;
      }
      if (r.timedOut || r.code !== 0) {
        const reason = r.timedOut ? "Clone timed out (15 min limit)." : "Clone failed.";
        await finishStep("clone", "FAILED", reason);
        for (const k of ["install","minimum_gate","repo_tests"]) await skipStep(k, "Skipped because clone failed.");
        await finalize("FAILED", reason, sanitizeSecretText(r.error || `git exited with code ${r.code}`));
        return;
      }
      await finishStep("clone", "PASSED", `Cloned branch ${run.branch}.`);
    }

    // read workspace files/scripts
    const files = fs.existsSync(workdir) ? fs.readdirSync(workdir) : [];
    let scripts = {};
    if (files.includes("package.json")) {
      try { scripts = JSON.parse(fs.readFileSync(path.join(workdir, "package.json"), "utf8"))?.scripts || {}; } catch { scripts = {}; }
    }

    // STEP 2: install
    await startStep("install");
    if (await isRepoRunCancelled(repoRunId) || totalExceeded()) {
      await finishStep("install", "CANCELLED", totalExceeded() ? "Run timed out." : "Run cancelled.");
      for (const k of ["minimum_gate","repo_tests"]) await skipStep(k, "Skipped because run was cancelled.");
      await finalize("CANCELLED", totalExceeded() ? "Run timed out (30 min limit)." : "Run cancelled by user.");
      return;
    }
    const install = isLocal ? null : planInstall(files);
    if (isLocal) {
      await skipStep("install", "Local folder runs use existing dependencies (as-is mode); install skipped to avoid modifying your source.");
    } else if (!install) {
      await skipStep("install", "No package.json found; dependency install not applicable.");
    } else {
      const r = await runStepShell("install", install.command, { cwd: workdir });
      if (r.cancelled || await isRepoRunCancelled(repoRunId)) {
        await finishStep("install", "CANCELLED", "Install cancelled.");
        for (const k of ["minimum_gate","repo_tests"]) await skipStep(k, "Skipped because run was cancelled.");
        await finalize("CANCELLED", "Run cancelled by user.");
        return;
      }
      if (r.timedOut || r.code !== 0) {
        await finishStep("install", "FAILED", r.timedOut ? "Install timed out (15 min limit)." : "Dependency install failed.");
        for (const k of ["minimum_gate","repo_tests"]) await skipStep(k, "Skipped because dependency install failed.");
        await finalize("FAILED", "Dependency install failed.", sanitizeSecretText(r.error || `exit code ${r.code}`));
        return;
      }
      await finishStep("install", "PASSED", "Dependencies installed.");
    }

    // STEP 3: minimum gate
    await startStep("minimum_gate");
    if (await isRepoRunCancelled(repoRunId) || totalExceeded()) {
      await finishStep("minimum_gate", "CANCELLED", totalExceeded() ? "Run timed out." : "Run cancelled.");
      await skipStep("repo_tests", "Skipped because run was cancelled.");
      await finalize("CANCELLED", totalExceeded() ? "Run timed out (30 min limit)." : "Run cancelled by user.");
      return;
    }
    const gate = planMinimumGate(files, scripts);
    if (gate.skipReason) {
      await skipStep("minimum_gate", gate.skipReason);
    } else {
      let gateFailed = false;
      let gateSummary = "";
      for (const cmd of gate.commands) {
        const r = await runStepShell("minimum_gate", cmd.command, { cwd: workdir });
        if (r.cancelled || await isRepoRunCancelled(repoRunId)) {
          await finishStep("minimum_gate", "CANCELLED", "Minimum gate cancelled.");
          await skipStep("repo_tests", "Skipped because run was cancelled.");
          await finalize("CANCELLED", "Run cancelled by user.");
          return;
        }
        if (r.timedOut || r.code !== 0) {
          gateFailed = true;
          gateSummary = `${cmd.label} failed${r.timedOut ? " (timed out)" : ` (exit code ${r.code})`}.`;
          break;
        }
      }
      if (gateFailed) {
        await finishStep("minimum_gate", "FAILED", gateSummary);
        await skipStep("repo_tests", "Skipped because minimum gate failed.");
        await finalize("FAILED", `Minimum gate failed: ${gateSummary}`, gateSummary);
        return;
      }
      await finishStep("minimum_gate", "PASSED", `Minimum gate passed (${gate.commands.length} command(s)).`);
    }

    // STEP 4: repo tests
    await startStep("repo_tests");
    if (await isRepoRunCancelled(repoRunId) || totalExceeded()) {
      await finishStep("repo_tests", "CANCELLED", totalExceeded() ? "Run timed out." : "Run cancelled.");
      await finalize("CANCELLED", totalExceeded() ? "Run timed out (30 min limit)." : "Run cancelled by user.");
      return;
    }
    const testPlan = planRepoTest(scripts, String(run.module_code ?? ""), workdir);
    if (!testPlan.command) {
      await skipStep("repo_tests", testPlan.skipReason || "No test found");
      if (run.module_code) {
        await finalize("FAILED", `Module ${run.module_code} tests were not run.`, testPlan.skipReason || "No module tests found.");
        return;
      }
      await finalize("COMPLETED", "Minimum gate passed. No test found in repository.");
      return;
    }
    {
      const r = await runStepShell("repo_tests", testPlan.command.command, { cwd: workdir, env: testPlan.command.env });
      if (r.cancelled || await isRepoRunCancelled(repoRunId)) {
        await finishStep("repo_tests", "CANCELLED", "Repository tests cancelled.");
        await finalize("CANCELLED", "Run cancelled by user.");
        return;
      }
      if (r.timedOut || r.code !== 0) {
        const suiteLabel = run.module_code ? `Module ${run.module_code} tests` : "Repository tests";
        await finishStep("repo_tests", "FAILED", r.timedOut ? `${suiteLabel} timed out (15 min limit).` : `${suiteLabel} failed (exit code ${r.code}).`);
        await finalize("FAILED", `${suiteLabel} failed.`, `exit code ${r.code}`);
        return;
      }
      const suiteLabel = run.module_code ? `Module ${run.module_code} tests` : "Repository tests";
      await finishStep("repo_tests", "PASSED", `${suiteLabel} passed.`);
    }

    await finalize("COMPLETED", run.module_code ? `Minimum gate and module ${run.module_code} tests passed.` : "Minimum gate and repository tests passed.");
  } catch (error) {
    const detail = sanitizeSecretText(error instanceof Error ? error.message : String(error));
    appendCombined(`\n[worker] Fatal error: ${detail}\n`);
    for (const step of await getRepoSteps(repoRunId)) {
      if (step.status === "RUNNING" || step.status === "PENDING") {
        await updateRepoStep(step.id, { status: step.status === "RUNNING" ? "FAILED" : "SKIPPED", summary: step.status === "RUNNING" ? "Worker error." : "Skipped due to worker error.", finished_at: new Date() });
      }
    }
    await finalize("FAILED", "Worker error while running repository tests.", detail);
  }
}

const worker = new Worker(
  RUN_QUEUE_NAME,
  async (job) => {
    const runId = Number(job.data?.runId);
    if (!Number.isInteger(runId) || runId <= 0) return;

    const run = await getRun(runId);
    if (!run) return;
    if (run.status === "CANCELLED") return;
    if (run.cancel_requested_at) {
      await finishRun(runId, { status: "CANCELLED", summary: "Run cancelled before start.", errorSummary: "" });
      return;
    }

    const claimed = await markRunning(runId);
    if (!claimed) return;

    const fresh = await getRun(runId);
    if (!fresh) return;
    if (!fresh.command) {
      await finishRun(runId, { status: "FAILED", summary: "No command configured.", errorSummary: "Missing command" });
      return;
    }

    await runCommand(runId, fresh);
  },
  { connection, concurrency: 1 },
);

worker.on("ready", () => {
  console.log(`[worker] listening on queue ${RUN_QUEUE_NAME}`);
  startScheduler();
});
worker.on("completed", (job) => console.log(`[worker] completed job ${job.id}`));
worker.on("failed", async (job, err) => {
  console.error(`[worker] job ${job?.id} failed`, err);
  const runId = Number(job?.data?.runId);
  if (Number.isInteger(runId) && runId > 0) {
    try {
      await finishRun(runId, { status: "FAILED", summary: "Worker failed.", errorSummary: err?.message ?? "Worker error" });
      await appendLog(runId, 999999, "error", `[worker] Unhandled worker error: ${err?.message ?? String(err)}`);
    } catch {
      // ignore
    }
  }
});

const repoWorker = new Worker(
  REPO_RUN_QUEUE_NAME,
  async (job) => {
    const repoRunId = Number(job.data?.repoRunId);
    if (!Number.isInteger(repoRunId) || repoRunId <= 0) return;
    await executeRepoRun(repoRunId);
  },
  { connection, concurrency: 1 },
);

repoWorker.on("ready", () => console.log(`[worker] listening on queue ${REPO_RUN_QUEUE_NAME}`));
repoWorker.on("completed", (job) => console.log(`[worker] completed repo-run job ${job.id}`));
repoWorker.on("failed", async (job, err) => {
  console.error(`[worker] repo-run job ${job?.id} failed`, err);
  const repoRunId = Number(job?.data?.repoRunId);
  if (Number.isInteger(repoRunId) && repoRunId > 0) {
    try {
      await updateRepoRun(repoRunId, { status: 'FAILED', summary: 'Worker failed.', error_summary: err?.message ?? 'Worker error', finished_at: new Date() });
    } catch {}
  }
});

async function shutdown() {
  console.log("[worker] shutting down...");
  if (scheduleTimer) clearInterval(scheduleTimer);
  await worker.close();
  await repoWorker.close();
  await connection.quit();
  await pool.end();
  process.exit(0);
}

process.on("SIGINT", () => { void shutdown(); });
process.on("SIGTERM", () => { void shutdown(); });


