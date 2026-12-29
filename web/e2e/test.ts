import { type Page, test as base } from "@playwright/test";
import { standInForClerk } from "./clerk-stand-in";
import { imageryRequests } from "./helpers";

export { expect, type Locator, type Page } from "@playwright/test";

/**
 * Opening a page also waits until React runs it. Before that, a page from the
 * server looks ready, but a click does nothing, and React writes the server's
 * text over what a test types. React marks each element that it runs. The
 * map's own buttons are not React's.
 */
function waitForReact(page: Page) {
  const { goto, reload } = page;
  const ready = () =>
    page.waitForFunction(() =>
      [
        ...document.querySelectorAll(
          ":is(a, button, input, select, textarea):not(.maplibregl-map *)",
        ),
      ].every((part) =>
        Object.keys(part).some((key) => key.startsWith("__reactProps")),
      ),
    );
  page.goto = async (...to) => {
    const response = await goto.apply(page, to);
    // A test that asks for less looks at the page before React runs it.
    if (!to[1]?.waitUntil) await ready();
    return response;
  };
  page.reload = async (...options) => {
    const response = await reload.apply(page, options);
    await ready();
    return response;
  };
}

/**
 * Playwright's test, with stand-ins for Clerk and Esri and no way out: a page that
 * asks for anything outside this machine fails its test (ADR 051).
 */
export const test = base.extend<{ insideOnly: undefined }>({
  insideOnly: [
    async ({ context }, use) => {
      context.on("page", waitForReact);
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
      imageryRequests(context);
      await use(undefined);
      base.expect(outside).toEqual([]);
    },
    { auto: true },
  ],
});
