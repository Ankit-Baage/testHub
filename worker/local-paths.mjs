import fs from "node:fs";
import path from "node:path";

const IGNORED_DIRS = new Set([
  "node_modules",
  ".git",
  ".next",
  "dist",
  "build",
  "coverage",
  "data",
]);

export function getAllowedLocalRoots(env = process.env) {
  const raw = String(env?.TESTHUB_LOCAL_PROJECT_ROOTS ?? "").trim();
  if (!raw) return [];
  return raw
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => path.resolve(s));
}

export function isPathInsideRoot(candidate, root) {
  const rel = path.relative(root, candidate);
  return !!rel && !rel.startsWith("..") && !path.isAbsolute(rel);
}

function realRootFor(root) {
  try {
    return fs.existsSync(root) ? fs.realpathSync(root) : root;
  } catch {
    return root;
  }
}

function findContainingRoot(candidate, roots) {
  for (const root of roots) {
    if (isPathInsideRoot(candidate, root)) return root;
  }
  return null;
}

export function resolveAllowedLocalPath(input, roots = getAllowedLocalRoots()) {
  const raw = String(input ?? "").trim();
  if (!raw) throw new Error("Local folder path is required.");
  if (raw.length > 500 || /[\r\n\0]/.test(raw)) throw new Error("Local folder path is invalid.");
  if (roots.length === 0) {
    throw new Error("Local folder runs are not enabled. Configure TESTHUB_LOCAL_PROJECT_ROOTS on the server.");
  }
  if (raw.split(/[\\/]/).some((seg) => seg === "..")) {
    throw new Error("Parent directory traversal (..) is not allowed.");
  }

  const candidate = path.isAbsolute(raw) ? path.resolve(raw) : path.resolve(roots[0], raw);
  const root = findContainingRoot(candidate, roots);
  if (!root) {
    throw new Error("This folder is outside the allowed local project roots.");
  }

  let stat;
  try {
    stat = fs.statSync(candidate);
  } catch {
    throw new Error("The local folder does not exist or is not accessible.");
  }
  if (!stat.isDirectory()) {
    throw new Error("The resolved path is not a folder.");
  }

  let real;
  try {
    real = fs.realpathSync(candidate);
  } catch {
    throw new Error("The local folder could not be verified.");
  }
  if (!isPathInsideRoot(real, realRootFor(root))) {
    throw new Error("This folder resolves outside the allowed local project roots.");
  }

  return {
    path: candidate,
    displayPath: candidate,
    name: path.basename(candidate),
    root,
  };
}

export function listAllowedLocalProjects(roots = getAllowedLocalRoots(), max = 100) {
  const projects = [];
  const seen = new Set();
  for (const root of roots) {
    let entries;
    try {
      if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) continue;
      entries = fs.readdirSync(root, { withFileTypes: true });
    } catch {
      continue;
    }
    const realRoot = realRootFor(root);
    for (const entry of entries) {
      if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
      if (IGNORED_DIRS.has(entry.name) || entry.name.startsWith(".")) continue;
      const full = path.resolve(root, entry.name);
      try {
        if (!fs.statSync(full).isDirectory()) continue;
        if (!isPathInsideRoot(fs.realpathSync(full), realRoot)) continue;
      } catch {
        continue;
      }
      const key = full.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      projects.push({ path: full, displayPath: full, name: entry.name, root });
      if (projects.length >= max) return projects.sort((a, b) => a.name.localeCompare(b.name));
    }
  }
  return projects.sort((a, b) => a.name.localeCompare(b.name));
}
