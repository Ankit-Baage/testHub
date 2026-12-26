import { describe, expect, it } from "vitest";

import { parseCiWebhookPayload } from "../../lib/webhooks/payload";

const valid = {
  projectId: 1,
  source: "github-actions",
  event: "RUN_FAILED",
  externalId: "build-123",
};

describe("CI webhook payload validation", () => {
  it("accepts the allowlisted shape and defaults the run name", () => {
    expect(parseCiWebhookPayload(valid)).toEqual({ ...valid, runName: "CI RUN_FAILED" });
    expect(parseCiWebhookPayload({ ...valid, runName: "Nightly smoke" }).runName).toBe("Nightly smoke");
  });

  it("rejects unknown fields", () => {
    expect(() => parseCiWebhookPayload({ ...valid, unexpected: true })).toThrow(/Unexpected field/);
  });

  it("rejects invalid identifiers, sources and events", () => {
    expect(() => parseCiWebhookPayload({ ...valid, projectId: "abc" })).toThrow(/projectId/);
    expect(() => parseCiWebhookPayload({ ...valid, source: "bad source!" })).toThrow(/source/);
    expect(() => parseCiWebhookPayload({ ...valid, event: "RUN_STARTED" })).toThrow(/event/);
    expect(() => parseCiWebhookPayload({ ...valid, externalId: "" })).toThrow(/externalId/);
    expect(() => parseCiWebhookPayload({ ...valid, runName: "x".repeat(121) })).toThrow(/runName/);
  });

  it("rejects non-object bodies", () => {
    expect(() => parseCiWebhookPayload(null)).toThrow(/JSON object/);
    expect(() => parseCiWebhookPayload([])).toThrow(/JSON object/);
  });
});
