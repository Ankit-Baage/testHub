import { describe, expect, it } from "vitest";
import {
  generateResetToken,
  hashResetToken,
  isTokenUsable,
  isValidResetTokenFormat,
  validateNewPassword,
} from "../../lib/auth/password-reset-utils";
import { parseYearOfJoining, ValidationError } from "../../lib/validation";

describe("password reset utilities", () => {
  it("generates a high-entropy token and matching SHA-256 hash", () => {
    const first = generateResetToken();
    const second = generateResetToken();

    expect(first.token).not.toBe(second.token);
    expect(isValidResetTokenFormat(first.token)).toBe(true);
    expect(first.tokenHash).toBe(hashResetToken(first.token));
    expect(first.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(first.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it("rejects malformed reset tokens", () => {
    expect(isValidResetTokenFormat("")).toBe(false);
    expect(isValidResetTokenFormat("short")).toBe(false);
    expect(isValidResetTokenFormat("../etc/passwd")).toBe(false);
    expect(isValidResetTokenFormat("a".repeat(32) + "!")).toBe(false);
  });

  it("checks token expiration and single-use status", () => {
    const now = new Date("2026-06-01T12:00:00.000Z");
    const future = new Date("2026-06-01T13:00:00.000Z");
    const past = new Date("2026-06-01T11:59:59.000Z");

    expect(isTokenUsable(null, now)).toBe(false);
    expect(isTokenUsable({ expiresAt: future, usedAt: null }, now)).toBe(true);
    expect(isTokenUsable({ expiresAt: past, usedAt: null }, now)).toBe(false);
    expect(isTokenUsable({ expiresAt: future, usedAt: now }, now)).toBe(false);
  });

  it("validates new password strength and confirmation match", () => {
    expect(validateNewPassword("short", "short")).toMatch(/at least 8/);
    expect(validateNewPassword("StrongPass123", "DifferentPass")).toMatch(/do not match/);
    expect(validateNewPassword("StrongPass123", "StrongPass123")).toBeNull();
  });
});

describe("parseYearOfJoining", () => {
  it("accepts blank or valid 4-digit years and rejects invalid values", () => {
    expect(parseYearOfJoining("")).toBeNull();
    expect(parseYearOfJoining(null)).toBeNull();
    expect(parseYearOfJoining("2022")).toBe(2022);
    expect(() => parseYearOfJoining("22")).toThrow(ValidationError);
    expect(() => parseYearOfJoining("1900")).toThrow(ValidationError);
    expect(() => parseYearOfJoining("2999")).toThrow(ValidationError);
    expect(() => parseYearOfJoining("abcd")).toThrow(ValidationError);
  });
});
