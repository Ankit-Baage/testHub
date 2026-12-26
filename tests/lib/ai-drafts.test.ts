import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  connect: vi.fn(),
  clientQuery: vi.fn(),
  release: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("../../lib/db", () => ({
  pool: { query: mocks.query, connect: mocks.connect },
}));

import {
  approveAiDraft,
  getAiDraftByIdForUser,
  listAiDraftsForUser,
  rejectAiDraft,
} from "../../lib/data/ai-drafts";

const draftRow = {
  id: 5,
  project_id: 10,
  project_name: "Project Alpha",
  module_id: 2,
  module_name: "Checkout",
  module_code: "CO",
  title: "AI draft",
  description: "",
  preconditions: "",
  expected_result: "",
  steps: [{ action: "Open checkout", expectedResult: "Checkout opens" }],
  test_type: "MANUAL",
  priority: "MEDIUM",
  severity: "MEDIUM",
  status: "GENERATED",
  focus: "edge cases",
  verified_context: { project: { id: 10, name: "Project Alpha" }, modules: [] },
  ai_suggestions: [],
  model: "llama3.2",
  prompt_digest: "digest",
  created_by: "1",
  created_by_name: "Admin",
  edited_by: null,
  edited_at: null,
  reviewed_by: null,
  reviewed_at: null,
  review_note: "",
  approved_test_case_id: null,
  created_at: new Date("2026-12-19T10:00:00.000Z"),
  updated_at: new Date("2026-12-19T10:00:00.000Z"),
};

describe("AI draft data access", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.connect.mockResolvedValue({
      query: mocks.clientQuery,
      release: mocks.release,
    });
  });

  it("scopes tester reads to author or assignments", async () => {
    mocks.query.mockResolvedValueOnce({ rows: [draftRow] });

    const drafts = await listAiDraftsForUser({ id: "2", role: "tester" });

    const sql = String(mocks.query.mock.calls[0][0]);
    expect(sql).toContain("d.created_by");
    expect(sql).toContain("project_assignments");
    expect(sql).toContain("test_assignments");
    expect(mocks.query.mock.calls[0][1]).toEqual(["2"]);
    expect(drafts[0]).toMatchObject({ id: 5, status: "GENERATED", projectId: 10 });
  });

  it("returns only a visible single draft", async () => {
    mocks.query.mockResolvedValueOnce({ rows: [] });
    const result = await getAiDraftByIdForUser({ id: "2", role: "tester" }, 5);
    expect(result).toBeNull();
    expect(mocks.query.mock.calls[0][1]).toEqual(["2", 5]);
  });

  it("approval creates a new case without updating existing cases", async () => {
    mocks.clientQuery.mockImplementation(async (sql: string) => {
      if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK") return { rows: [] };
      if (sql.includes("SELECT * FROM ai_test_case_drafts")) return { rows: [draftRow] };
      if (sql.includes("INSERT INTO test_cases")) return { rows: [{ id: 55 }] };
      return { rows: [] };
    });

    const result = await approveAiDraft(5, "1");

    expect(result).toEqual({ ok: true, caseId: 55 });
    const calls = mocks.clientQuery.mock.calls.map((call) => String(call[0]));
    expect(calls.some((sql) => sql.includes("INSERT INTO test_cases"))).toBe(true);
    expect(calls.some((sql) => sql.includes("INSERT INTO test_steps"))).toBe(true);
    expect(calls.some((sql) => sql.includes("UPDATE test_cases"))).toBe(false);
    expect(mocks.clientQuery).toHaveBeenCalledWith("COMMIT");
    expect(mocks.release).toHaveBeenCalled();
  });

  it("does not reject a draft that is no longer pending", async () => {
    mocks.clientQuery.mockImplementation(async (sql: string) => {
      if (sql === "BEGIN" || sql === "ROLLBACK") return { rows: [] };
      if (sql.includes("SELECT status FROM ai_test_case_drafts")) {
        return { rows: [{ status: "APPROVED" }] };
      }
      return { rows: [] };
    });

    expect(await rejectAiDraft(5, "1", "late")).toBe(false);
    expect(mocks.clientQuery).toHaveBeenCalledWith("ROLLBACK");
    expect(mocks.release).toHaveBeenCalled();
  });
});
