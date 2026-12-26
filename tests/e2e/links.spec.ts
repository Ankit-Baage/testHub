import { expect, test, type Page } from "@playwright/test";

/**
 * Minimum website gate: broken internal links/assets.
 * Crawls the public entry pages and asserts internal links and same-origin assets resolve.
 */

async function collectHrefs(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out = new Set<string>();
    for (const a of Array.from(document.querySelectorAll("a[href]"))) {
      const href = (a as HTMLAnchorElement).getAttribute("href")?.trim();
      if (href) out.add(href);
    }
    return [...out];
  });
}

async function collectAssetUrls(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const urls = new Set<string>();
    const add = (value: string | null | undefined) => {
      const v = value?.trim();
      if (v) urls.add(v);
    };
    for (const el of Array.from(document.querySelectorAll("img[src]"))) add((el as HTMLImageElement).getAttribute("src"));
    for (const el of Array.from(document.querySelectorAll("script[src]"))) add(el.getAttribute("src"));
    for (const el of Array.from(document.querySelectorAll("link[href]"))) add((el as HTMLLinkElement).getAttribute("href"));
    return [...urls];
  });
}

function isSkippable(href: string): boolean {
  return (
    href.startsWith("#") ||
    href.startsWith("mailto:") ||
    href.startsWith("tel:") ||
    href.startsWith("javascript:") ||
    href.startsWith("data:")
  );
}

function isSameOrigin(url: string, base: URL): boolean {
  try {
    return new URL(url, base).origin === base.origin;
  } catch {
    return false;
  }
}

test("minimum gate: public pages have no broken internal links or assets", async ({ page, baseURL }) => {
  expect(baseURL).toBeTruthy();
  const base = new URL(baseURL!);
  const entryPages = ["/login", "/forgot-password"];
  const checked = new Set<string>();
  const failures: string[] = [];

  for (const entry of entryPages) {
    const response = await page.goto(entry, { waitUntil: "domcontentloaded" });
    expect(response?.status(), `entry ${entry} status`).toBeLessThan(400);

    const hrefs = await collectHrefs(page);
    for (const href of hrefs) {
      if (isSkippable(href)) continue;
      const url = new URL(href, base);
      if (url.origin !== base.origin) continue; // external links are not owned by this gate
      const key = url.pathname + url.search;
      if (checked.has(key)) continue;
      checked.add(key);

      const res = await page.request.get(url.toString());
      if (res.status() >= 400) {
        failures.push(`LINK ${key} -> ${res.status()}`);
      }
    }

    const assets = await collectAssetUrls(page);
    for (const asset of assets) {
      if (isSkippable(asset) || !isSameOrigin(asset, base)) continue;
      const url = new URL(asset, base);
      const key = url.pathname + url.search;
      if (checked.has(`asset:${key}`)) continue;
      checked.add(`asset:${key}`);
      const res = await page.request.get(url.toString());
      if (res.status() >= 400) {
        failures.push(`ASSET ${key} -> ${res.status()}`);
      }
    }
  }

  expect(failures, failures.join("\n")).toEqual([]);
});
