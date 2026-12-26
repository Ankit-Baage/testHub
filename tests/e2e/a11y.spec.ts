import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/**
 * Minimum website gate: automated accessibility scan.
 * Scans key public pages with axe. This is a baseline (not a full manual audit).
 */
const pages = ["/login", "/forgot-password"];

for (const path of pages) {
  test(`a11y: ${path} has no serious/critical axe violations`, async ({ page }) => {
    await page.goto(path, { waitUntil: "domcontentloaded" });

    const results = await new AxeBuilder({ page })
      // Keep baseline focused and stable: WCAG A/AA automated rules.
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();

    const serious = results.violations.filter((v) =>
      v.impact === "serious" || v.impact === "critical",
    );

    const summary = serious
      .map((v) => {
        const nodes = v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ");
        return `[${v.impact}] ${v.id}: ${v.help} (${v.nodes.length} node(s)) ${nodes}`;
      })
      .join("\n");

    expect(serious, summary).toEqual([]);
  });
}
