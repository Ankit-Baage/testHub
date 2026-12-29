import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("../../lib/db", () => ({ pool: { query: mocks.query } }));

import { buildAiProjectContext, contextDigest } from "../../lib/ai/context";

describe("AI verified-facts context", () => {
  beforeEach(() => vi.clearAllMocks());

  it("builds a snapshot only from real Task Management Center records", async () => {
    mocks.query
      .mockResolvedValueOnce({
        rows: [{ id: 1, name: "Store", code: "STORE", description: "Real project" }],
      })
      .mockResolvedValueOnce({
        rows: [{ id: 2, name: "Checkout", code: "CO", description: "Real module" }],
      })
      .mockResolvedValueOnce({
        rows: [{
          id: 7,
          title: "Existing case",
          module_name: "Checkout",
          description: "Real description",
          preconditions: "Real preconditions",
          expected_result: "Real expected result",
          priority: "HIGH",
          status: "ACTIVE",
        }],
      })
      .mockResolvedValueOnce({
        rows: [{ test_case_id: 7, step_order: 1, action: "Real action", expected_result: "Real step result" }],
      });

    const context = await buildAiProjectContext(1);

    expect(context.project).toMatchObject({ id: 1, name: "Store", code: "STORE" });
    expect(context.modules).toHaveLength(1);
    expect(context.existingCases[0]).toMatchObject({
      id: 7,
      title: "Existing case",
      moduleName: "Checkout",
      steps: [{ action: "Real action", expectedResult: "Real step result" }],
    });
    expect(context.truncated).toBe(false);
    expect(contextDigest(context)).toMatch(/^[a-f0-9]{64}$/);
  });

  it("fails clearly when the project does not exist", async () => {
    mocks.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });
    await expect(buildAiProjectContext(99)).rejects.toThrow(/Project not found/);
  });
});

