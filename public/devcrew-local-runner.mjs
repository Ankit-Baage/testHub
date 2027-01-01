#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import path from "node:path";
import fs from "node:fs";
import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";

function parseArgs(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (!argument.startsWith("--")) continue;
    const key = argument.slice(2);
    const next = argv[index + 1];
    if (next && !next.startsWith("--")) {
      options[key] = next;
      index += 1;
    } else {
      options[key] = "true";
    }
  }
  return options;
}

function parseCounts(output) {
  const clean = output.replace(/\u001b\[[0-9;]*m/g, "");
  const jestLine = clean.split(/\r?\n/).find((line) => /^\s*Tests:\s+.*(?:passed|failed|skipped|total)/i.test(line));
  if (jestLine) {
    const value = (label) => Number(jestLine.match(new RegExp(`(\\d+)\\s+${label}\\b`, "i"))?.[1] ?? 0);
    const passed = value("passed");
    const failed = value("failed");
    const skipped = value("skipped") + value("pending");
    const total = value("total") || passed + failed + skipped;
    if (total > 0) return { testsTotal: total, testsPassed: passed, testsFailed: failed, testsSkipped: skipped };
  }

  const vitestLine = clean.split(/\r?\n/).find((line) => /^\s*Tests\s+.*\(\d+\)/i.test(line));
  if (vitestLine) {
    const passed = Number(vitestLine.match(/(\d+)\s+passed/i)?.[1] ?? 0);
    const failed = Number(vitestLine.match(/(\d+)\s+failed/i)?.[1] ?? 0);
    const skipped = Number(vitestLine.match(/(\d+)\s+skipped/i)?.[1] ?? 0);
    const total = Number(vitestLine.match(/\((\d+)\)/)?.[1] ?? passed + failed + skipped);
    if (total > 0) return { testsTotal: total, testsPassed: passed, testsFailed: failed, testsSkipped: skipped };
  }

  const nodeTests = clean.match(/^\s*ℹ\s+tests\s+(\d+)\s*$/m);
  if (nodeTests) {
    const testsTotal = Number(nodeTests[1]);
    return {
      testsTotal,
      testsPassed: Number(clean.match(/^\s*ℹ\s+pass\s+(\d+)\s*$/m)?.[1] ?? 0),
      testsFailed: Number(clean.match(/^\s*ℹ\s+fail\s+(\d+)\s*$/m)?.[1] ?? 0),
      testsSkipped: Number(clean.match(/^\s*ℹ\s+skipped\s+(\d+)\s*$/m)?.[1] ?? 0),
    };
  }
  return { testsTotal: null, testsPassed: null, testsFailed: null, testsSkipped: null };
}

function gitValue(cwd, args) {
  const result = spawnSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  return result.status === 0 ? result.stdout.trim() : "";
}

async function readToken(options) {
  if (options.token) return String(options.token).trim();
  const terminal = readline.createInterface({ input: stdin, output: stdout });
  try {
    return (await terminal.question("Paste the one-time token from TestHub: ")).trim();
  } finally {
    terminal.close();
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const baseUrl = String(options.url ?? "").trim().replace(/\/+$/, "");
  if (!baseUrl) {
    console.error("Usage: node devcrew-local-runner.mjs --url https://your-testhub.example [--cmd \"npm test\"]");
    process.exit(2);
  }
  const cwd = path.resolve(String(options.cwd ?? process.cwd()));
  const packagePath = path.join(cwd, "package.json");
  const customCommand = String(options.cmd ?? "").trim();
  const requestedTestPath = String(options["test-path"] ?? "").trim().replaceAll("\\", "/");
  let resolvedTestPath = "";
  if (requestedTestPath) {
    if (requestedTestPath.startsWith("/") || requestedTestPath.split("/").some((part) => !part || part === "." || part === ".." || !/^[A-Za-z0-9_-]+$/.test(part))) {
      console.error("The module test path is invalid.");
      process.exit(2);
    }
    const candidates = [requestedTestPath, path.posix.join("src", requestedTestPath)];
    resolvedTestPath = candidates.find((candidate) => {
      try { return fs.statSync(path.join(cwd, candidate)).isDirectory(); } catch { return false; }
    }) ?? "";
    if (!resolvedTestPath) {
      console.error(`No module test folder found at ${candidates.join(" or ")}. Add the module tests there or pass a custom command with --cmd.`);
      process.exit(2);
    }
  }
  let command = customCommand;
  if (!command) {
    if (!fs.existsSync(packagePath)) {
      console.error("No package.json found in this folder. Run the command from the project repository root, or pass --cmd.");
      process.exit(2);
    }
    const packageJson = JSON.parse(fs.readFileSync(packagePath, "utf8"));
    if (!packageJson.scripts?.test) {
      console.error("This project has no test script in package.json. Pass its test command with --cmd.");
      process.exit(2);
    }
    command = resolvedTestPath ? `npm test -- ${resolvedTestPath}` : "npm test";
  }
  const token = await readToken(options);
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
    console.error("The TestHub token format is invalid. Create a new local-run token from the assignment page.");
    process.exit(2);
  }

  const commandLabel = customCommand ? "Custom test command" : resolvedTestPath ? `npm test · ${resolvedTestPath}` : "npm test";
  console.log(`Running local tests in ${cwd}: ${commandLabel}`);
  const startedAt = Date.now();
  const result = spawnSync(command, {
    cwd,
    shell: true,
    encoding: "utf8",
    maxBuffer: 5 * 1024 * 1024,
    stdio: ["inherit", "pipe", "pipe"],
    env: { ...process.env, CI: "true" },
  });
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}${result.error ? `\n${result.error.message}` : ""}`;
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.error) console.error(result.error.message);

  const passed = result.status === 0;
  const payload = {
    status: passed ? "PASSED" : "FAILED",
    commandLabel,
    durationMs: Date.now() - startedAt,
    branch: gitValue(cwd, ["rev-parse", "--abbrev-ref", "HEAD"]),
    commitSha: gitValue(cwd, ["rev-parse", "HEAD"]),
    ...parseCounts(output),
  };
  const response = await fetch(`${baseUrl}/api/local-runs`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  const responseBody = await response.json().catch(() => null);
  if (!response.ok) {
    console.error(`TestHub could not record this local run (${response.status}): ${responseBody?.error ?? "Unknown error"}`);
    process.exit(1);
  }
  console.log(`\nLocal run ${passed ? "passed" : "failed"} and was recorded in TestHub as run #${responseBody.runId}.`);
  console.log("Only status, test counts, duration, branch, and commit were sent. Source files and console output stayed on this computer.");
  if (!passed) process.exit(result.status ?? 1);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Local runner failed.");
  process.exit(1);
});
