import { expect, test } from "@playwright/test";

/**
 * Minimum website gate: smoke.
 * Verifies key public pages respond successfully and render core UI without console errors.
 */
const pages = [
  {
    path: "/login",
    heading: "Welcome back",
    title: /Sign In .*Task Management Center/i,
    action: { role: "button" as const, name: "Sign in" },
  },
  {
    path: "/forgot-password",
    heading: "Forgot your password?",
    title: /Forgot Password .*Task Management Center/i,
    action: { role: "button" as const, name: "Send reset link" },
  },
];

for (const pageDef of pages) {
  test(`smoke: ${pageDef.path} loads`, async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on("pageerror", (err) => consoleErrors.push(String(err)));
    page.on("console", (msg) => {
      if (msg.type() === "error" || msg.type() === "assert") {
        const text = msg.text();
        // Ignore noisy browser/resource/HMR noise that is not an app failure.
        if (/favicon|Failed to load resource|ERR_ABORTED|WebSocket connection to/i.test(text)) return;
        consoleErrors.push(text);
      }
    });

    const response = await page.goto(pageDef.path, { waitUntil: "domcontentloaded" });
    expect(response, `no response for ${pageDef.path}`).toBeTruthy();
    expect(response!.status(), `unexpected status for ${pageDef.path}`).toBeLessThan(500);
    expect(response!.status(), `unexpected status for ${pageDef.path}`).toBeGreaterThanOrEqual(200);
    expect(response!.status(), `unexpected status for ${pageDef.path}`).toBeLessThan(400);

    await expect(page).toHaveTitle(pageDef.title);
    await expect(page.getByRole("heading", { name: pageDef.heading })).toBeVisible();
    await expect(page.getByRole(pageDef.action.role, { name: pageDef.action.name })).toBeVisible();
    await expect(page.locator("body")).toBeVisible();

    expect(consoleErrors, `console/page errors on ${pageDef.path}:\n${consoleErrors.join("\n")}`).toEqual([]);
  });
}

test("smoke: root redirects to login when unauthenticated", async ({ page }) => {
  const response = await page.goto("/", { waitUntil: "domcontentloaded" });
  expect(response).toBeTruthy();
  expect(response!.status()).toBeLessThan(500);
  await expect(page).toHaveURL(/\/login(?:\?|$)/);
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
});

