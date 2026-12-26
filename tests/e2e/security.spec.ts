import { expect, test } from "@playwright/test";

/**
 * Minimum website gate: basic security headers.
 * Checks conservative baseline headers on public HTML responses.
 */
const requiredHeaders: Array<{ name: string; value?: RegExp; message: string }> = [
  { name: "x-content-type-options", value: /^nosniff$/i, message: "prevents MIME sniffing" },
  { name: "referrer-policy", message: "controls referrer leakage" },
  { name: "x-frame-options", value: /^(deny|sameorigin)$/i, message: "reduces clickjacking risk" },
  { name: "permissions-policy", message: "disables unused browser features by default" },
];

test("security headers: public pages return baseline headers", async ({ request }) => {
  const response = await request.get("/login");
  expect(response.status()).toBe(200);

  const headers = response.headers();
  const missing: string[] = [];
  for (const required of requiredHeaders) {
    const actual = headers[required.name];
    if (!actual) {
      missing.push(`${required.name} (missing) - ${required.message}`);
      continue;
    }
    if (required.value && !required.value.test(actual)) {
      missing.push(`${required.name}=${actual} (unexpected) - ${required.message}`);
    }
  }

  expect(missing, `Missing/invalid security headers:\n${missing.join("\n")}`).toEqual([]);
});
