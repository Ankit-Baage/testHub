import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  hasWebhookSecret: vi.fn(),
  isValidWebhookSecret: vi.fn(),
  getWebhookSecretHeaderName: vi.fn(),
  parseCiWebhookPayload: vi.fn(),
  recordCiWebhookEvent: vi.fn(),
  listCiWebhookConfigsForUser: vi.fn(),
  isBlocked: vi.fn(),
  recordFailure: vi.fn(),
  clearFailures: vi.fn(),
  getApiSessionUser: vi.fn(),
  canAccessProject: vi.fn(),
}));

vi.mock("../../lib/webhooks/auth", () => ({
  hasWebhookSecret: mocks.hasWebhookSecret,
  isValidWebhookSecret: mocks.isValidWebhookSecret,
  getWebhookSecretHeaderName: mocks.getWebhookSecretHeaderName,
}));
vi.mock("../../lib/webhooks/payload", () => ({
  parseCiWebhookPayload: mocks.parseCiWebhookPayload,
}));
vi.mock("../../lib/data/webhooks", () => ({
  recordCiWebhookEvent: mocks.recordCiWebhookEvent,
  listCiWebhookConfigsForUser: mocks.listCiWebhookConfigsForUser,
}));
vi.mock("../../lib/auth/rate-limit", () => ({
  isBlocked: mocks.isBlocked,
  recordFailure: mocks.recordFailure,
  clearFailures: mocks.clearFailures,
}));
vi.mock("../../lib/data/access", () => ({ canAccessProject: mocks.canAccessProject }));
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
  };
});

import { POST as postWebhook } from "../../app/api/webhooks/ci/route";
import { GET as getConfigs } from "../../app/api/webhooks/route";

const payload = {
  projectId: 1,
  source: "github-actions",
  event: "RUN_FAILED",
  externalId: "build-123",
  runName: "Nightly smoke",
};

function request(body: unknown = payload) {
  return new Request("http://local/api/webhooks/ci", {
    method: "POST",
    headers: { "x-testhub-webhook-secret": "test-secret" },
    body: JSON.stringify(body),
  });
}

describe("CI webhook API authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isBlocked.mockReturnValue(false);
    mocks.hasWebhookSecret.mockReturnValue(true);
    mocks.isValidWebhookSecret.mockReturnValue(true);
    mocks.getWebhookSecretHeaderName.mockReturnValue("x-testhub-webhook-secret");
    mocks.parseCiWebhookPayload.mockReturnValue(payload);
  });

  it("rejects blocked callers before authentication", async () => {
    mocks.isBlocked.mockReturnValue(true);
    const res = await postWebhook(request());
    expect(res.status).toBe(429);
    expect(mocks.isValidWebhookSecret).not.toHaveBeenCalled();
  });

  it("returns 503 when no server secret is configured", async () => {
    mocks.hasWebhookSecret.mockReturnValue(false);
    const res = await postWebhook(request());
    expect(res.status).toBe(503);
  });

  it("records a failed secret attempt and rejects it", async () => {
    mocks.isValidWebhookSecret.mockReturnValue(false);
    const res = await postWebhook(request());
    expect(res.status).toBe(401);
    expect(mocks.recordFailure).toHaveBeenCalledWith("ci-webhook-secret");
    expect(mocks.recordCiWebhookEvent).not.toHaveBeenCalled();
  });

  it("rejects invalid JSON and invalid payloads", async () => {
    const badJson = new Request("http://local/api/webhooks/ci", {
      method: "POST",
      headers: { "x-testhub-webhook-secret": "test-secret" },
      body: "{bad",
    });
    expect((await postWebhook(badJson)).status).toBe(400);

    mocks.parseCiWebhookPayload.mockImplementation(() => { throw new Error("event is not allowed."); });
    expect((await postWebhook(request())).status).toBe(400);
  });

  it("creates a run for a valid verified event and clears failure history", async () => {
    mocks.recordCiWebhookEvent.mockResolvedValue({ runId: 12, duplicate: false });
    const res = await postWebhook(request());
    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toMatchObject({ runId: 12, duplicate: false });
    expect(mocks.clearFailures).toHaveBeenCalledWith("ci-webhook-secret");
    expect(mocks.recordCiWebhookEvent).toHaveBeenCalledWith(payload);
  });

  it("returns the existing run for a replayed event", async () => {
    mocks.recordCiWebhookEvent.mockResolvedValue({ runId: 12, duplicate: true });
    const res = await postWebhook(request());
    expect(res.status).toBe(200);
  });

  it("rejects a payload with no active configuration", async () => {
    mocks.recordCiWebhookEvent.mockResolvedValue(null);
    const res = await postWebhook(request());
    expect(res.status).toBe(403);
  });

  it("returns 500 when recording fails", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.recordCiWebhookEvent.mockRejectedValue(new Error("db down"));
    const res = await postWebhook(request());
    expect(res.status).toBe(500);
    consoleError.mockRestore();
  });

  it("protects configuration reads with session auth and project scope", async () => {
    mocks.getApiSessionUser.mockResolvedValue(null);
    expect((await getConfigs(new Request("http://local/api/webhooks"))).status).toBe(401);

    const user = { id: "2", email: "t@example.com", role: "tester" };
    mocks.getApiSessionUser.mockResolvedValue(user);
    mocks.canAccessProject.mockResolvedValue(false);
    mocks.listCiWebhookConfigsForUser.mockResolvedValue([]);
    const res = await getConfigs(new Request("http://local/api/webhooks?projectId=99"));
    expect(res.status).toBe(200);
    expect(mocks.canAccessProject).toHaveBeenCalledWith(user, 99);
    expect(mocks.listCiWebhookConfigsForUser).toHaveBeenCalledWith(user, undefined);
  });
});
