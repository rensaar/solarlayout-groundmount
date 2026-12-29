import { type BrowserContext, type Page, test as base } from "@playwright/test";
import { ESRI_TEST_KEY } from "../playwright.config";
import { standInForClerk } from "./clerk-stand-in";

export { expect, type Page } from "@playwright/test";

/**
 * Waits until React runs the page. Before that, a page from the server looks
 * ready, but a click does nothing, and React writes the server's text over
 * what a test types. React marks each element that it runs. The map's own
 * buttons are not React's.
 */
const reactRuns = (page: Page) =>
  page.waitForFunction(() =>
    [
      ...document.querySelectorAll(
        ":is(a, button, input, select, textarea):not(.maplibregl-map *)",
      ),
    ].every((part) =>
      Object.keys(part).some((key) => key.startsWith("__reactProps")),
    ),
  );

/** Answers Esri's imagery with a drawn tile, and records each address that carries the test key. */
async function standInForEsri(context: BrowserContext) {
  const asked: string[] = [];
  await context.route("https://ibasemaps-api.arcgis.com/**", (route) => {
    const { pathname, searchParams } = new URL(route.request().url());
    if (searchParams.get("token") !== ESRI_TEST_KEY) return route.fallback();
    asked.push(pathname);
    return route.fulfill({ contentType: "image/png", body: TILE });
  });
  return asked;
}

// A 1-pixel PNG.
const TILE = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

/**
 * Playwright's test, with stand-ins for Clerk and Esri and no way out: a page
 * that asks for anything outside this machine fails its test (ADR 051). Opening
 * a page also waits until it can be used.
 */
export const test = base.extend<{ imagery: string[] }>({
  /** The tiles that the map asked for. */
  imagery: [
    async ({ context }, use) => {
      const outside: string[] = [];
      await context.route(
        (url) => url.hostname !== "localhost",
        (route) => {
          const { host, pathname } = new URL(route.request().url());
          outside.push(`${route.request().method()} ${host}${pathname}`);
          return route.abort();
        },
      );
      await standInForClerk(context);
      await use(await standInForEsri(context));
      base.expect(outside).toEqual([]);
    },
    { auto: true },
  ],
  page: async ({ page }, runTest) => {
    const { goto } = page;
    page.goto = async (...to) => {
      const response = await goto.apply(page, to);
      await reactRuns(page);
      return response;
    };
    await runTest(page);
  },
});
