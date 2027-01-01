import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const workspaces = ["admin", "tech-lead", "tester"];
const extensions = new Set([".ts", ".tsx", ".mts", ".js", ".jsx"]);
const importPattern = /(?:\bfrom\s*|\bimport\s*|\brequire\s*\()\s*["']([^"']+)["']/g;
const violations = [];

function sourceFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(fullPath);
    return extensions.has(path.extname(entry.name)) ? [fullPath] : [];
  });
}

for (const workspace of workspaces) {
  const workspaceRoot = path.join(root, "modules", workspace);
  for (const file of sourceFiles(workspaceRoot)) {
    const source = fs.readFileSync(file, "utf8");
    for (const match of source.matchAll(importPattern)) {
      const specifier = match[1];
      let resolved;
      if (specifier.startsWith("@/")) resolved = path.join(root, specifier.slice(2));
      else if (specifier.startsWith(".")) resolved = path.resolve(path.dirname(file), specifier);
      else continue;

      const relativeTarget = path.relative(path.join(root, "modules"), resolved).split(path.sep);
      const targetWorkspace = relativeTarget[0];
      if (workspaces.includes(targetWorkspace) && targetWorkspace !== workspace) {
        violations.push(`${path.relative(root, file)} imports modules/${targetWorkspace} (${specifier})`);
      }
    }
  }
}

if (violations.length) {
  console.error("Workspace import boundary violations:\n" + violations.map((item) => `- ${item}`).join("\n"));
  process.exitCode = 1;
} else {
  console.log("Workspace boundaries are clear: role workspaces do not import sibling role workspaces.");
}
