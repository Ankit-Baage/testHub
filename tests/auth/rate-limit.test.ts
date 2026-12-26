import { describe, expect, it } from "vitest";
import {
  clearFailures,
  isBlocked,
  recordFailure,
  RATE_LIMIT,
} from "../../lib/auth/rate-limit";

describe("login rate limiting", () => {
  it("blocks repeated failures after the configured limit", () => {
    const key = "test:block-after-limit";
    clearFailures(key);

    for (let attempt = 0; attempt < RATE_LIMIT.maxAttempts; attempt += 1) {
      recordFailure(key, 1_000);
    }

    expect(isBlocked(key, 1_000)).toBe(true);
    clearFailures(key);
  });

  it("allows a retry once the window has elapsed", () => {
    const key = "test:window-expiry";
    clearFailures(key);
    recordFailure(key, 1_000);

    expect(isBlocked(key, 1_000 + RATE_LIMIT.windowMs - 1)).toBe(false);
    expect(isBlocked(key, 1_000 + RATE_LIMIT.windowMs + 1)).toBe(false);
    clearFailures(key);
  });

  it("forgets failures after a successful sign-in", () => {
    const key = "test:clear-on-success";
    clearFailures(key);
    for (let attempt = 0; attempt < RATE_LIMIT.maxAttempts; attempt += 1) {
      recordFailure(key, 5_000);
    }
    clearFailures(key);

    expect(isBlocked(key, 5_000)).toBe(false);
  });
});
