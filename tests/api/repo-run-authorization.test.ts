import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  listRemoteBranches: vi.fn(),
  getRepoRunById: vi.fn(),
  readRunReportFile: vi.fn(),
}));

vi.mock("../../auth", () => ({
  auth: mocks.auth,
}));

vi.mock("../../lib/repo-runs/git", async () => {
  const actual = await vi.importActual<typeof import("../../lib/repo-runs/git")>("../../lib/repo-runs/git");
  return {
    ...actual,
    listRemoteBranches: mocks.listRemoteBranches,
  };
});

vi.mock("../../lib/data/repo-runs", () => ({
  getRepoRunById: mocks.getRepoRunById,
}));

vi.mock("../../lib/data/run-reports", () => ({
  readRunReportFile: mocks.readRunReportFile,
}));

import { POST as listBranches } from "../../app/api/repo-runs/branches/route";
import { POST as verifyLocalProjects } from "../../app/api/repo-runs/local-projects/route";
import { GET as readRunReport } from "../../app/api/repo-runs/[id]/report/route";

describe("repo-runs APIs", () => {
  let tempRoot: string;
  let originalLocalRoots: string | undefined;

  beforeEach(() => {
    vi.clearAllMocks();
    originalLocalRoots = process.env.TESTHUB_LOCAL_PROJECT_ROOTS;
    delete process.env.TESTHUB_ALLOWED_REPO_URL_PREFIXES;
    tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "testhub-api-local-"));
    fs.mkdirSync(path.join(tempRoot, "admin-frontend"), { recursive: true });
  });

  afterEach(() => {
    if (originalLocalRoots === undefined) delete process.env.TESTHUB_LOCAL_PROJECT_ROOTS;
    else process.env.TESTHUB_LOCAL_PROJECT_ROOTS = originalLocalRoots;
    fs.rmSync(tempRoot, { recursive: true, force: true });
  });

  it("rejects unauthenticated requests", async () => {
    mocks.auth.mockResolvedValue(null);
    const res = await listBranches(
      new Request("http://local/api/repo-runs/branches", {
        method: "POST",
        body: JSON.stringify({ repoUrl: "https://github.com/org/repo.git" }),
      }),
    );
    expect(res.status).toBe(401);
    expect(mocks.listRemoteBranches).not.toHaveBeenCalled();
  });

  it("rejects invalid repo URL for authenticated users", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "2", role: "tester", email: "t@example.com" } });
    const res = await listBranches(
      new Request("http://local/api/repo-runs/branches", {
        method: "POST",
        body: JSON.stringify({ repoUrl: "https://example.com/not-allowed/repo.git" }),
      }),
    );
    expect(res.status).toBe(400);
    expect(mocks.listRemoteBranches).not.toHaveBeenCalled();
  });

  it("marks protected branches as not selectable for testers", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "2", role: "tester", email: "t@example.com" } });
    mocks.listRemoteBranches.mockResolvedValue({
      defaultBranch: "main",
      branches: [
        { name: "main", isDefault: true, protected: true },
        { name: "dev", isDefault: false, protected: false },
      ],
    });

    const res = await listBranches(
      new Request("http://local/api/repo-runs/branches", {
        method: "POST",
        body: JSON.stringify({ repoUrl: "https://github.com/org/repo.git" }),
      }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.branches).toEqual([
      { name: "main", isDefault: true, protected: true, selectable: false },
      { name: "dev", isDefault: false, protected: false, selectable: true },
    ]);
  });

  it("local-projects rejects unauthenticated requests", async () => {
    mocks.auth.mockResolvedValue(null);
    const res = await verifyLocalProjects(
      new Request("http://local/api/repo-runs/local-projects", {
        method: "POST",
        body: JSON.stringify({ path: path.join(tempRoot, "admin-frontend") }),
      }),
    );
    expect(res.status).toBe(401);
  });

  it("local-projects verifies an allowed folder and discovers projects", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "2", role: "tester", email: "t@example.com" } });
    process.env.TESTHUB_LOCAL_PROJECT_ROOTS = tempRoot;
    const target = path.join(tempRoot, "admin-frontend");
    const res = await verifyLocalProjects(
      new Request("http://local/api/repo-runs/local-projects", {
        method: "POST",
        body: JSON.stringify({ path: target }),
      }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.resolved.path).toBe(target);
    expect(body.projects.map((p: { name: string }) => p.name)).toContain("admin-frontend");
  });

  it("local-projects rejects paths outside configured roots", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "1", role: "admin", email: "a@example.com" } });
    process.env.TESTHUB_LOCAL_PROJECT_ROOTS = tempRoot;
    const res = await verifyLocalProjects(
      new Request("http://local/api/repo-runs/local-projects", {
        method: "POST",
        body: JSON.stringify({ path: path.join(os.tmpdir(), "some-other-folder") }),
      }),
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.ok).toBe(false);
  });

  it("report API rejects unauthenticated requests", async () => {
    mocks.auth.mockResolvedValue(null);
    const res = await readRunReport(new Request("http://local/api/repo-runs/1/report"), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(res.status).toBe(401);
    expect(mocks.getRepoRunById).not.toHaveBeenCalled();
  });

  it("report API enforces run-level scoping and returns report content", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "2", role: "tester", email: "t@example.com" } });
    mocks.getRepoRunById.mockResolvedValue({ id: 1 });
    mocks.readRunReportFile.mockReturnValue("# Test run #1\n");
    const res = await readRunReport(new Request("http://local/api/repo-runs/1/report?file=report.md"), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(res.status).toBe(200);
    expect(mocks.getRepoRunById).toHaveBeenCalledWith({ id: "2", role: "tester", email: "t@example.com" }, 1);
    expect(mocks.readRunReportFile).toHaveBeenCalledWith({ id: 1 }, "report.md");
    expect(await res.text()).toContain("# Test run #1");
  });

  it("report API returns 404 when run is not accessible", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "2", role: "tester", email: "t@example.com" } });
    mocks.getRepoRunById.mockResolvedValue(null);
    const res = await readRunReport(new Request("http://local/api/repo-runs/9/report"), {
      params: Promise.resolve({ id: "9" }),
    });
    expect(res.status).toBe(404);
    expect(mocks.readRunReportFile).not.toHaveBeenCalled();
  });
});
