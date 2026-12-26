import { describe, expect, it } from "vitest";
import {
  getRoleCredentialHash,
  hashPassword,
  verifyPassword,
} from "../../lib/auth/password";

describe("password credentials", () => {
  it("stores a bcrypt hash and verifies only the matching password", async () => {
    const hash = hashPassword("Local-Test-Password!42");

    expect(hash).toMatch(/^\$2[aby]\$/);
    expect(await verifyPassword("Local-Test-Password!42", hash)).toBe(true);
    expect(await verifyPassword("wrong-password", hash)).toBe(false);
    expect(await verifyPassword("anything", "not-a-bcrypt-hash")).toBe(false);
  }, 15000);

  it("reads role credentials only from protected server env vars", () => {
    const originalTester = process.env.TESTHUB_SHARED_PASSWORD_HASH;
    const originalAdmin = process.env.TESTHUB_ADMIN_PASSWORD_HASH;
    const testerHash = hashPassword("tester-secret");

    try {
      process.env.TESTHUB_SHARED_PASSWORD_HASH = testerHash;
      delete process.env.TESTHUB_ADMIN_PASSWORD_HASH;

      expect(getRoleCredentialHash("tester")).toBe(testerHash);
      expect(() => getRoleCredentialHash("admin")).toThrow(
        /TESTHUB_ADMIN_PASSWORD_HASH/,
      );

      process.env.TESTHUB_ADMIN_PASSWORD_HASH = "plaintext-value";
      expect(() => getRoleCredentialHash("admin")).toThrow(
        /TESTHUB_ADMIN_PASSWORD_HASH/,
      );
    } finally {
      if (originalTester === undefined) delete process.env.TESTHUB_SHARED_PASSWORD_HASH;
      else process.env.TESTHUB_SHARED_PASSWORD_HASH = originalTester;
      if (originalAdmin === undefined) delete process.env.TESTHUB_ADMIN_PASSWORD_HASH;
      else process.env.TESTHUB_ADMIN_PASSWORD_HASH = originalAdmin;
    }
  });
});
