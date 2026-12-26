import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getApiSessionUser: vi.fn(),
  listReportsForUser: vi.fn(),
  getReportById: vi.fn(),
  listReportVersions: vi.fn(),
  listReportReviews: vi.fn(),
  reviewReport: vi.fn(),
  addReportComment: vi.fn(),
  recordActivity: vi.fn(),
}));

vi.mock("../../lib/auth/api", () => {
  function apiError(message: string, status: number) {
    return Response.json({ error: message }, { status });
  }
  return {
    getApiSessionUser: mocks.getApiSessionUser,
    apiError,
    isApiAdmin: (user: { role: string } | null) => !!user && user.role === "admin",
    requireApiUser: async () => {
      const user = await mocks.getApiSessionUser();
      if (!user) return { error: apiError("Authentication required.", 401) };
      return { user };
    },
    requireApiAdmin: async () => {
      const user = await mocks.getApiSessionUser();
      if (!user) return { error: apiError("Authentication required.", 401) };
      if (user.role !== "admin") return { error: apiError("Administrator access required.", 403) };
      return { user };
    },
  };
});

vi.mock("../../lib/data/reports", () => ({
  listReportsForUser: mocks.listReportsForUser,
  getReportById: mocks.getReportById,
  listReportVersions: mocks.listReportVersions,
  listReportReviews: mocks.listReportReviews,
  reviewReport: mocks.reviewReport,
  addReportComment: mocks.addReportComment,
}));
vi.mock("../../lib/data/activity", () => ({ recordActivity: mocks.recordActivity }));
vi.mock("../../lib/db", () => ({ pool: { query: vi.fn(async () => ({ rowCount: 1, rows: [] })) } }));

import { GET as getReports } from "../../app/api/reports/route";
import { GET as getReport } from "../../app/api/reports/[id]/route";
import { POST as review } from "../../app/api/reports/[id]/review/route";
import { POST as comment } from "../../app/api/reports/[id]/comments/route";

function ctx(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe("report API authorization", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rejects anonymous access to report list", async () => {
    mocks.getApiSessionUser.mockResolvedValue(null);
    const res = await getReports(new Request("http://local/api/reports"));
    expect(res.status).toBe(401);
  });

  it("does not expose another user's report to a tester", async () => {
    mocks.getApiSessionUser.mockResolvedValue({ id: "2", email: "t@example.com", role: "tester" });
    mocks.getReportById.mockResolvedValue(null);
    const res = await getReport(new Request("http://local/api/reports/77"), ctx("77"));
    expect(res.status).toBe(404);
  });

  it("blocks tester from reviewing a report", async () => {
    mocks.getApiSessionUser.mockResolvedValue({ id: "2", email: "t@example.com", role: "tester" });
    const res = await review(new Request("http://local/api/reports/1/review", { method: "POST", body: JSON.stringify({ versionId: 1, decision: "APPROVED" }) }), ctx("1"));
    expect(res.status).toBe(403);
    expect(mocks.reviewReport).not.toHaveBeenCalled();
  });

  it("allows admin to review a submitted report", async () => {
    mocks.getApiSessionUser.mockResolvedValue({ id: "1", email: "admin@example.com", role: "admin" });
    mocks.getReportById.mockResolvedValue({ id: 10, authorId: "2", status: "SUBMITTED" });
    mocks.reviewReport.mockResolvedValue(undefined);
    const res = await review(new Request("http://local/api/reports/10/review", {
      method: "POST",
      body: JSON.stringify({ versionId: 5, decision: "CHANGES_REQUESTED", comment: "Please add issue details." }),
    }), ctx("10"));
    expect(res.status).toBe(200);
    expect(mocks.reviewReport).toHaveBeenCalledWith({
      reportId: 10,
      versionId: 5,
      reviewerId: "1",
      decision: "CHANGES_REQUESTED",
      comment: "Please add issue details.",
    });
  });

  it("blocks comment when tester cannot access the report", async () => {
    mocks.getApiSessionUser.mockResolvedValue({ id: "2", email: "t@example.com", role: "tester" });
    mocks.getReportById.mockResolvedValue(null);
    const res = await comment(new Request("http://local/api/reports/10/comments", { method: "POST", body: JSON.stringify({ body: "hello" }) }), ctx("10"));
    expect(res.status).toBe(404);
    expect(mocks.addReportComment).not.toHaveBeenCalled();
  });
});
