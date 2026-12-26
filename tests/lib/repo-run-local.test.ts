import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  getAllowedLocalRoots,
  isPathInsideRoot,
  listAllowedLocalProjects,
  resolveAllowedLocalPath,
} from "../../lib/repo-runs/local";

describe("local folder allowlist", () => {
  let tempRoot: string;

  beforeEach(() => {
    tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "testhub-local-"));
    fs.mkdirSync(path.join(tempRoot, "admin-frontend"), { recursive: true });
    fs.mkdirSync(path.join(tempRoot, "admin-frontend", "node_modules"), { recursive: true });
    fs.mkdirSync(path.join(tempRoot, ".hidden"), { recursive: true });
  });

  afterEach(() => {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  });

  it("parses multiple roots from environment", () => {
    const roots = getAllowedLocalRoots({
      TESTHUB_LOCAL_PROJECT_ROOTS: `${tempRoot}, ${path.join(tempRoot, "admin-frontend")}`,
    });
    expect(roots).toEqual([tempRoot, path.join(tempRoot, "admin-frontend")]);
  });

  it("resolves a path under an allowed root", () => {
    const target = path.join(tempRoot, "admin-frontend");
    const resolved = resolveAllowedLocalPath(target, [tempRoot]);
    expect(resolved.path).toBe(target);
    expect(resolved.name).toBe("admin-frontend");
    expect(resolved.root).toBe(tempRoot);
  });

  it("accepts a relative path inside the first allowed root", () => {
    const resolved = resolveAllowedLocalPath("admin-frontend", [tempRoot]);
    expect(resolved.path).toBe(path.join(tempRoot, "admin-frontend"));
  });

  it("rejects paths outside the allowed root", () => {
    const outside = path.join(os.tmpdir(), "definitely-outside-testhub-root");
    expect(() => resolveAllowedLocalPath(outside, [tempRoot])).toThrow(/outside/);
  });

  it("rejects parent directory traversal", () => {
    const raw = `${tempRoot}${path.sep}..${path.sep}escape`;
    expect(() => resolveAllowedLocalPath(raw, [tempRoot])).toThrow(/traversal/);
  });

  it("rejects missing folders", () => {
    expect(() => resolveAllowedLocalPath(path.join(tempRoot, "does-not-exist"), [tempRoot])).toThrow(/does not exist/);
  });

  it("rejects files instead of folders", () => {
    const file = path.join(tempRoot, "notes.txt");
    fs.writeFileSync(file, "hello", "utf8");
    expect(() => resolveAllowedLocalPath(file, [tempRoot])).toThrow(/not a folder/);
  });

  it("rejects symlinks that escape the allowed root", () => {
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), "testhub-outside-"));
    try {
      const link = path.join(tempRoot, "escape-link");
      try {
        fs.symlinkSync(outside, link, "junction");
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === "EPERM") return;
        throw err;
      }
      expect(() => resolveAllowedLocalPath(link, [tempRoot])).toThrow(/outside/);
    } finally {
      fs.rmSync(outside, { recursive: true, force: true });
    }
  });

  it("disables local runs when no roots are configured", () => {
    expect(() => resolveAllowedLocalPath(tempRoot, [])).toThrow(/not enabled/);
  });

  it("discovers only direct non-ignored project folders", () => {
    const projects = listAllowedLocalProjects([tempRoot]);
    expect(projects.map((p) => p.name)).toEqual(["admin-frontend"]);
    expect(projects[0].displayPath).toBe(path.join(tempRoot, "admin-frontend"));
  });

  it("checks containment strictly", () => {
    expect(isPathInsideRoot(path.join(tempRoot, "admin-frontend"), tempRoot)).toBe(true);
    expect(isPathInsideRoot(tempRoot, tempRoot)).toBe(false);
    expect(isPathInsideRoot(path.join(os.tmpdir(), "other"), tempRoot)).toBe(false);
  });
});
