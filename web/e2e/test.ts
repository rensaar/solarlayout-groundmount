import { test as base } from "@playwright/test";
import { standInForClerk } from "./clerk-stand-in";
import { imageryRequests } from "./helpers";

export { expect, type Locator, type Page } from "@playwright/test";

/**
 * Playwright's test, with stand-ins for Clerk and Esri and no way out: a page that
 * asks for anything outside this machine fails its test (ADR 051).
 */
export const test = base.extend<{ insideOnly: undefined }>({
  insideOnly: [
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
      imageryRequests(context);
      await use(undefined);
      base.expect(outside).toEqual([]);
    },
    { auto: true },
  ],
});
