import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  getWebhookSecretHeaderName,
  hasWebhookSecret,
  isValidWebhookSecret,
} from "../../lib/webhooks/auth";

describe("CI webhook secret", () => {
  const original = process.env.TESTHUB_WEBHOOK_SECRET;

  beforeEach(() => {
    process.env.TESTHUB_WEBHOOK_SECRET = "local-webhook-secret";
  });

  afterEach(() => {
    if (original === undefined) delete process.env.TESTHUB_WEBHOOK_SECRET;
    else process.env.TESTHUB_WEBHOOK_SECRET = original;
  });

  it("uses the documented header name", () => {
    expect(getWebhookSecretHeaderName()).toBe("x-testhub-webhook-secret");
  });

  it("requires a configured secret", () => {
    expect(hasWebhookSecret()).toBe(true);
    delete process.env.TESTHUB_WEBHOOK_SECRET;
    expect(hasWebhookSecret()).toBe(false);
    expect(isValidWebhookSecret("local-webhook-secret")).toBe(false);
  });

  it("accepts only the exact configured secret", () => {
    expect(isValidWebhookSecret("local-webhook-secret")).toBe(true);
    expect(isValidWebhookSecret("wrong")).toBe(false);
    expect(isValidWebhookSecret(null)).toBe(false);
    expect(isValidWebhookSecret("")).toBe(false);
  });
});
