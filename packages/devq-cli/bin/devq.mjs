#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";

const configPath = path.join(os.homedir(), ".devq", "config.json");
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function argsOf(args) {
  const options = { positional: [] };
  for (let index = 0; index < args.length; index += 1) {
    const item = args[index];
    if (!item.startsWith("--")) { options.positional.push(item); continue; }
    const [key, inline] = item.slice(2).split("=", 2);
    const next = inline ?? args[index + 1];
    if (inline === undefined && next && !next.startsWith("--")) index += 1;
    options[key] = next && !next.startsWith("--") ? next : "true";
  }
  return options;
}

function loadConfig() {
  try { return JSON.parse(fs.readFileSync(configPath, "utf8")); } catch { return {}; }
}

function saveConfig(value) {
  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  fs.writeFileSync(configPath, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
  try { fs.chmodSync(configPath, 0o600); } catch { /* Windows ACLs inherit from the user profile. */ }
}

async function ask(question, initial = "") {
  const terminal = createInterface({ input: stdin, output: stdout });
  try {
    const answer = (await terminal.question(initial ? `${question} [${initial}]: ` : `${question}: `)).trim();
    return answer || initial;
  } finally { terminal.close(); }
}

async function getBaseUrl(options, config) {
  let value = String(options.url ?? process.env.DEVQ_URL ?? config.baseUrl ?? "").trim();
  if (!value) value = await ask("DevQ URL (the website where you sign in)");
  let url;
  try { url = new URL(value); } catch { throw new Error("Enter a valid DevQ URL, for example https://your-devq.vercel.app."); }
  if (url.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("DevQ needs HTTPS outside localhost.");
  const baseUrl = url.origin;
  saveConfig({ ...config, baseUrl });
  return baseUrl;
}

async function deviceSignIn(baseUrl) {
  const started = await fetch(`${baseUrl}/api/devq/auth/device`, { method: "POST" });
  const device = await started.json().catch(() => ({}));
  if (!started.ok || !device.deviceCode || !device.userCode) throw new Error(device.error ?? "Could not start DevQ sign-in.");
  const url = `${baseUrl}/devq/authorize?code=${encodeURIComponent(device.userCode)}`;
  console.log("\nSign in to DevQ in your browser and approve this local command.");
  console.log(`Open: ${url}`);
  console.log(`Code: ${device.userCode}\n`);

  const startedAt = Date.now();
  while (Date.now() - startedAt < Number(device.expiresIn ?? 600) * 1000) {
    await pause(2500);
    const response = await fetch(`${baseUrl}/api/devq/auth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deviceCode: device.deviceCode }),
    });
    if (response.status === 202) continue;
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.accessToken) throw new Error(result.error ?? "DevQ sign-in failed.");
    return String(result.accessToken);
  }
  throw new Error("The DevQ sign-in code expired. Run this command again.");
}

function git(cwd, args) {
  const result = spawnSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  return result.status === 0 ? String(result.stdout ?? "").trim() : "";
}

function parseCounts(output) {
  const clean = output.replace(/\u001b\[[0-9;]*m/g, "");
  const jest = clean.split(/\r?\n/).find((line) => /^\s*Tests:\s+.*(?:passed|failed|skipped|total)/i.test(line));
  if (jest) {
    const count = (label) => Number(jest.match(new RegExp(`(\\d+)\\s+${label}\\b`, "i"))?.[1] ?? 0);
    const testsPassed = count("passed");
    const testsFailed = count("failed");
    const testsSkipped = count("skipped") + count("pending");
    const testsTotal = count("total") || testsPassed + testsFailed + testsSkipped;
    if (testsTotal) return { testsTotal, testsPassed, testsFailed, testsSkipped };
  }
  const vitest = clean.split(/\r?\n/).find((line) => /^\s*Tests\s+.*\(\d+\)/i.test(line));
  if (vitest) {
    const testsPassed = Number(vitest.match(/(\d+)\s+passed/i)?.[1] ?? 0);
    const testsFailed = Number(vitest.match(/(\d+)\s+failed/i)?.[1] ?? 0);
    const testsSkipped = Number(vitest.match(/(\d+)\s+skipped/i)?.[1] ?? 0);
    const testsTotal = Number(vitest.match(/\((\d+)\)/)?.[1] ?? testsPassed + testsFailed + testsSkipped);
    if (testsTotal) return { testsTotal, testsPassed, testsFailed, testsSkipped };
  }
  const nodeTotal = clean.match(/^\s*ℹ\s+tests\s+(\d+)\s*$/m);
  if (nodeTotal) return {
    testsTotal: Number(nodeTotal[1]),
    testsPassed: Number(clean.match(/^\s*ℹ\s+pass\s+(\d+)\s*$/m)?.[1] ?? 0),
    testsFailed: Number(clean.match(/^\s*ℹ\s+fail\s+(\d+)\s*$/m)?.[1] ?? 0),
    testsSkipped: Number(clean.match(/^\s*ℹ\s+skipped\s+(\d+)\s*$/m)?.[1] ?? 0),
  };
  return { testsTotal: null, testsPassed: null, testsFailed: null, testsSkipped: null };
}

function runTests(cwd) {
  const result = spawnSync("npm", ["test"], {
    cwd,
    shell: process.platform === "win32",
    encoding: "utf8",
    maxBuffer: 8 * 1024 * 1024,
    stdio: ["inherit", "pipe", "pipe"],
  });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.error) process.stderr.write(`${result.error.message}\n`);
  return { status: result.status === 0 ? "PASSED" : "FAILED", exitCode: result.status ?? 1, output: `${result.stdout ?? ""}\n${result.stderr ?? ""}` };
}

async function share(options) {
  const projectCode = String(options.project ?? options["project-code"] ?? "").trim();
  const moduleCode = String(options.module ?? options["module-code"] ?? "").trim();
  const assignmentRaw = String(options.assignment ?? "").trim();
  const assignmentId = assignmentRaw ? Number(assignmentRaw) : null;
  const suppliedAssignmentKind = String(options["assignment-kind"] ?? "").trim().toUpperCase();
  const assignmentKind = suppliedAssignmentKind || (assignmentRaw ? (moduleCode ? "MODULE" : "PROJECT") : "");
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(projectCode)) throw new Error("Usage: devq share --project PROJECT_CODE [--module MODULE_CODE] [--assignment ID]");
  if (moduleCode && !/^[A-Za-z0-9_-]{1,64}$/.test(moduleCode)) throw new Error("Module code may contain letters, numbers, hyphens, and underscores.");
  if (assignmentRaw && (!/^\d+$/.test(assignmentRaw) || !Number.isSafeInteger(assignmentId) || assignmentId <= 0 || !["PROJECT", "MODULE"].includes(assignmentKind))) throw new Error("Use a numeric --assignment ID; when --module is supplied DevQ treats it as a module assignment.");
  if (assignmentRaw && assignmentKind === "MODULE" && !moduleCode) throw new Error("A module assignment requires --module MODULE_CODE.");
  if (!assignmentRaw && assignmentKind) throw new Error("--assignment-kind requires --assignment ID.");
  const config = loadConfig();
  const baseUrl = await getBaseUrl(options, config);
  const accessToken = await deviceSignIn(baseUrl);
  const cwd = process.cwd();
  const packagePath = path.join(cwd, "package.json");
  if (!fs.existsSync(packagePath)) throw new Error("Run DevQ from the project repository root; package.json was not found.");
  const packageJson = JSON.parse(fs.readFileSync(packagePath, "utf8"));
  if (!packageJson.scripts?.test) throw new Error("This repo has no npm test script in package.json.");

  console.log(`Running npm test for ${projectCode}${moduleCode ? ` / ${moduleCode}` : " (project scope)"}...\n`);
  const startedAt = Date.now();
  const test = runTests(cwd);
  const payload = {
    projectCode,
    moduleCode: moduleCode || null,
    assignmentId,
    assignmentKind: assignmentRaw ? assignmentKind : null,
    status: test.status,
    commandLabel: "npm test · shared with DevQ",
    durationMs: Date.now() - startedAt,
    branch: git(cwd, ["rev-parse", "--abbrev-ref", "HEAD"]),
    commitSha: git(cwd, ["rev-parse", "HEAD"]),
    repository: git(cwd, ["remote", "get-url", "origin"]),
    ...parseCounts(test.output),
  };
  const response = await fetch(`${baseUrl}/api/devq/runs`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify(payload),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error ?? `DevQ could not share the result (${response.status}).`);
  console.log(`\n${payload.status === "PASSED" ? "Passed" : "Failed"} result shared to DevQ at ${payload.moduleCode ? "module" : "project"} level as run #${result.runId}.`);
  if (result.submittedForReview) console.log("The matching testing assignment was submitted to the lead for review.");
  console.log(`${baseUrl}/runs/${result.runId}`);
  if (test.exitCode !== 0) process.exitCode = test.exitCode;
}

async function main() {
  const options = argsOf(process.argv.slice(2));
  const command = options.positional[0];
  if (command === "share") return share(options);
  console.log("DevQ local test sharing\n\n  npx devq share --project PROJECT_CODE [--module MODULE_CODE] [--assignment ID]\n\nDevQ runs npm test, records every share, and infers module scope from --module.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "DevQ command failed.");
  process.exitCode = 1;
});
