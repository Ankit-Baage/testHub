import "server-only";

import fs from "node:fs";
import path from "node:path";
import type { RepoRunRow } from "./repo-runs";
import { assertSafeReportRelativePath } from "../repo-runs/run-reports";

const MAX_FILES = 200;
const MAX_FILE_BYTES = 2 * 1024 * 1024;

function resolveReportDir(run: RepoRunRow): string | null {
  if (!run.reportDir) return null;
  const expectedRelative = path.posix.join("data", "reports", "runs", String(run.id));
  if (run.reportDir.replace(/\\/g, "/") !== expectedRelative) return null;
  return path.resolve(process.cwd(), "data", "reports", "runs", String(run.id));
}

export type ReportFileEntry = {
  relativePath: string;
  sizeBytes: number;
};

export function listRunReportFiles(run: RepoRunRow): ReportFileEntry[] {
  const root = resolveReportDir(run);
  if (!root || !fs.existsSync(root)) return [];
  const files: ReportFileEntry[] = [];

  const walk = (dir: string, depth = 0) => {
    if (files.length >= MAX_FILES || depth > 6) return;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (files.length >= MAX_FILES) return;
      const abs = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(abs, depth + 1);
        continue;
      }
      if (!entry.isFile()) continue;
      let stat;
      try {
        stat = fs.statSync(/* turbopackIgnore: true */ abs);
      } catch {
        continue;
      }
      files.push({
        relativePath: path.relative(root, abs).replace(/\\/g, "/"),
        sizeBytes: stat.size,
      });
    }
  };

  walk(root);
  return files.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
}

export function readRunReportFile(run: RepoRunRow, relativePath: string): string | null {
  const root = resolveReportDir(run);
  if (!root) return null;
  let safeRel: string;
  try {
    safeRel = assertSafeReportRelativePath(relativePath);
  } catch {
    return null;
  }
  const abs = path.resolve(root, safeRel);
  const rel = path.relative(root, abs);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) return null;
  if (!/\.(log|json|md|xml|txt)$/i.test(safeRel)) return null;
  try {
    const stat = fs.statSync(/* turbopackIgnore: true */ abs);
    if (!stat.isFile() || stat.size > MAX_FILE_BYTES) return null;
    return fs.readFileSync(/* turbopackIgnore: true */ abs, "utf8");
  } catch {
    return null;
  }
}
