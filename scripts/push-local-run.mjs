/**
 * Run a test command locally on your workstation and push only the result
 * summary to a deployed Task Management Center instance via POST /api/webhooks/ci.
 * No project folders or source files are ever uploaded or stored in Task Management Center.
 *
 * Usage:
 *   node scripts/push-local-run.mjs --url https://your-app.vercel.app --project 1 --cmd "npm test"
 *
 * Environment variables (or flags):
 *   TESTHUB_URL             Base URL of Task Management Center (e.g. https://testhub.vercel.app)
 *   TESTHUB_WEBHOOK_SECRET  Shared secret matching TESTHUB_WEBHOOK_SECRET on Vercel
 *   TESTHUB_PROJECT_ID      Numeric project ID in Task Management Center
 *   TESTHUB_ASSIGNMENT_ID   Optional active module assignment ID
 *   TESTHUB_SOURCE          Webhook source name (default: "github-actions")
 */
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import path from "node:path";

function parseTestCounts(output) {
  const line = output.split(/\r?\n/).find((l) => /^\s*Tests\b:?\s+.*(passed|failed|skipped|total)/i.test(l));
  if (!line) return null;
  const num = (label) => {
    const match = line.match(new RegExp(`(\\d+)\\s+${label}\\b`, "i"));
    return match ? Number(match[1]) : 0;
  };
  const passed = num("passed");
  const failed = num("failed");
  const skipped = num("skipped");
  let total = num("total");
  if (!total) {
    const parenthesis = line.match(/\((\d+)\)/);
    if (parenthesis) total = Number(parenthesis[1]);
  }
  if (!total) total = passed + failed + skipped;
  if (!passed && !failed && !skipped && !total) return null;
  return { testsTotal: total, testsPassed: passed, testsFailed: failed, testsSkipped: skipped };
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith("--")) continue;
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith("--")) {
      out[key] = next;
      i += 1;
    } else {
      out[key] = "true";
    }
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const baseUrl = (args.url || process.env.TESTHUB_URL || "").trim().replace(/\/+$/, "");
  const secret = (args.secret || process.env.TESTHUB_WEBHOOK_SECRET || "").trim();
  const projectId = Number(args.project || process.env.TESTHUB_PROJECT_ID || "");
  const assignmentRaw = (args.assignment || process.env.TESTHUB_ASSIGNMENT_ID || "").trim();
  const assignmentId = assignmentRaw ? Number(assignmentRaw) : null;
  const source = (args.source || process.env.TESTHUB_SOURCE || "github-actions").trim();
  const cmd = (args.cmd || "").trim();
  const cwd = path.resolve(args.cwd || process.cwd());
  const runName = (args.name || `Local: ${path.basename(cwd)} (${cmd})`).slice(0, 120);

  if (!baseUrl || !secret || !Number.isInteger(projectId) || projectId <= 0 || !cmd ||
      (assignmentId !== null && (!Number.isSafeInteger(assignmentId) || assignmentId <= 0))) {
    console.error(
      "Usage: node scripts/push-local-run.mjs --url <TESTHUB_URL> --project <ID> --secret <WEBHOOK_SECRET> --cmd \"<command>\" [--assignment <ID>] [--cwd <dir>] [--source github-actions] [--name \"Run name\"]",
    );
    process.exit(1);
  }

  console.log(`Running locally in ${cwd}: ${cmd}`);
  const startedAt = Date.now();
  const child = spawnSync(cmd, {
    cwd,
    shell: true,
    encoding: "utf8",
    maxBuffer: 1024 * 1024,
    stdio: ["inherit", "pipe", "pipe"],
    env: { ...process.env, CI: "true" },
  });
  const output = `${child.stdout || ""}${child.stderr || ""}${child.error ? `\n${child.error.message}` : ""}`;
  if (child.stdout) process.stdout.write(child.stdout);
  if (child.stderr) process.stderr.write(child.stderr);
  if (child.error) console.error(child.error.message);
  const logs = `$ ${cmd}\n${output}`.slice(0, 100_000);
  const counts = parseTestCounts(output);
  const durationSec = ((Date.now() - startedAt) / 1000).toFixed(1);
  const passed = child.status === 0;
  const event = passed ? "RUN_COMPLETED" : "RUN_FAILED";
  const externalId = `local-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
  const gitValue = (args) => {
    const result = spawnSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    return result.status === 0 ? result.stdout.trim() : "";
  };
  const branch = gitValue(["rev-parse", "--abbrev-ref", "HEAD"]);
  const commitSha = gitValue(["rev-parse", "HEAD"]);

  console.log(`\nLocal command ${passed ? "PASSED" : "FAILED"} in ${durationSec}s. Reporting ${event} to ${baseUrl}...`);

  const res = await fetch(`${baseUrl}/api/webhooks/ci`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-testhub-webhook-secret": secret,
    },
    body: JSON.stringify({
      projectId,
      source,
      event,
      externalId,
      runName,
      ...(assignmentId ? { assignmentId } : {}),
      actor: process.env.USERNAME || process.env.USER || "",
      branch,
      commitSha,
      testSuiteStatus: passed ? "PASSED" : "FAILED",
      ...(counts || {}),
      logs,
    }),
  });

  const text = await res.text();
  if (!res.ok) {
    console.error(`Task Management Center webhook failed (${res.status}): ${text}`);
    process.exit(1);
  }

  console.log(`Recorded in Task Management Center: ${text}`);
  if (!passed) process.exit(child.status ?? 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

