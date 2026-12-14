import { setupClerkTestingToken } from "@clerk/testing/playwright";
import { expect, test } from "@playwright/test";
import { messages, pageTitle } from "../lib/messages";
import {
  expectAccessible,
  expectNoSidewaysScroll,
  useTheme,
  valueOf,
} from "./helpers";
import { signInAsTestUser } from "./test-user";

// Every page: it loads in the chosen theme, has 1 h1 and the right title,
// nothing scrolls sideways, and axe passes. Each runs at 3 widths (projects).
// Pages that use Clerk run against the development instance in .env, with a
// testing token (e2e/global.setup.ts) so its bot protection lets them in.
for (const theme of ["light", "dark"] as const) {
  test.describe(`${theme} theme`, () => {
    test.beforeEach(async ({ page }) => {
      await useTheme(page, theme);
      await setupClerkTestingToken({ page });
    });

    test("/ renders and is accessible", async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto("/");
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        messages.home.title,
      );
      await expect(page).toHaveTitle(messages.app.title);
      await expectNoSidewaysScroll(page);
      await expectAccessible(page);
      expect(errors).toEqual([]);
    });

    test("/build shows the running build from the API", async ({ page }) => {
      await page.goto("/build");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        messages.build.title,
      );
      await expect(page).toHaveTitle(pageTitle(messages.build.title));
      // The contract's example, served by e2e/mock-api.ts. Only what a person
      // sees counts: while React reveals the streamed details, a hidden copy
      // of them is briefly in the DOM.
      const details = page.locator("dl").filter({ visible: true });
      await expect(valueOf(details, messages.build.version)).toContainText(
        "0.1.0",
      );
      await expect(valueOf(details, messages.build.commit)).toContainText(
        "732d89f0c1e5",
      );
      await expectNoSidewaysScroll(page);
      await expectAccessible(page);
    });

    for (const [path, copy] of [
      ["/sign-in", messages.signIn],
      ["/sign-up", messages.signUp],
    ] as const) {
      test(`${path} shows Clerk's form in the catalog's words`, async ({
        page,
      }) => {
        await page.goto(path);
        await expect(page).toHaveTitle(pageTitle(copy.title));
        // Clerk's own heading, with the title the catalog gives it.
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
          copy.title,
        );
        await expect(page.getByText(copy.subtitle)).toBeVisible();
        // The page is the way in: the Nav holds the brand and no links.
        await expect(
          page
            .getByRole("navigation", { name: messages.nav.main })
            .getByRole("link"),
        ).toHaveText([messages.app.name]);
        // Clerk draws the logo link empty and adds the dashboard's logo when
        // the image arrives: check the form once it has.
        await expect(page.locator(".cl-logoImage")).toBeVisible();
        await expectNoSidewaysScroll(page);
        await expectAccessible(page);
      });
    }

    test("/account shows the caller's IDs from the API", async ({ page }) => {
      await signInAsTestUser(page);
      await page.goto("/account");
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        messages.account.title,
      );
      await expect(page).toHaveTitle(pageTitle(messages.account.title));
      // The contract's example for GET /v1/me, served by e2e/mock-api.ts.
      const you = page.getByRole("region", { name: messages.account.you });
      await expect(valueOf(you, messages.account.userId)).toContainText(
        "usr_01kc7v2m3n4p5q6r7s8t9v0w1x",
      );
      const organisation = page.getByRole("region", {
        name: messages.account.organisation,
      });
      await expect(
        valueOf(organisation, messages.account.organisationId),
      ).toContainText("ten_01kc7v2m3n4p5q6r7s8t9v0w1y");
      await expect(valueOf(organisation, messages.account.role)).toContainText(
        messages.account.roles.admin,
      );
      await expectNoSidewaysScroll(page);
      await expectAccessible(page);
    });

    test("/projects lists the organisation's projects", async ({ page }) => {
      await signInAsTestUser(page);
      await page.goto("/projects");
      const p = messages.projects;
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(p.title);
      await expect(page).toHaveTitle(pageTitle(p.title));
      // The contract's examples, served by e2e/mock-api.ts: a table from
      // tablet up, a record list on phones, either way a link per project.
      const bhadla = page
        .getByRole("link", { name: "Bhadla Phase 2" })
        .filter({ visible: true });
      await expect(bhadla).toHaveAttribute(
        "href",
        "/projects/prj_01kc7v2m3n4p5q6r7s8t9v0w1z",
      );
      await expect(
        page.getByText("50 MW").filter({ visible: true }),
      ).toBeVisible();
      // The example's role may create projects.
      await expect(page.getByRole("link", { name: p.new })).toBeVisible();
      // The example has a next page: on the first page, only "next" leads on,
      // carrying the API's cursor.
      const pager = page.getByRole("navigation", { name: p.pages });
      await expect(
        pager.getByRole("link", { name: p.firstPage }),
      ).toHaveAttribute("aria-disabled", "true");
      await expect(
        pager.getByRole("link", { name: p.nextPage }),
      ).toHaveAttribute("href", "/projects?cursor=AZ0sXgnL7xqm5mSFpwVJhQ");
      await expectNoSidewaysScroll(page);
      await expectAccessible(page);
    });

    test("a later page of projects leads back to the first", async ({
      page,
    }) => {
      await signInAsTestUser(page);
      await page.goto("/projects?cursor=AZ0sXgnL7xqm5mSFpwVJhQ");
      const p = messages.projects;
      const pager = page.getByRole("navigation", { name: p.pages });
      await expect(
        pager.getByRole("link", { name: p.firstPage }),
      ).toHaveAttribute("href", "/projects");
      await expectAccessible(page);
    });

    test("/projects/new shows the project form", async ({ page }) => {
      await signInAsTestUser(page);
      await page.goto("/projects/new");
      const f = messages.projects.form;
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        messages.projects.create.title,
      );
      await expect(page).toHaveTitle(pageTitle(messages.projects.create.title));
      await expect(page.getByRole("textbox", { name: f.name })).toBeVisible();
      await expect(
        page.getByRole("button", { name: messages.projects.create.submit }),
      ).toBeVisible();
      await expectNoSidewaysScroll(page);
      await expectAccessible(page);
    });

    test("/projects/{id} opens the project for editing", async ({ page }) => {
      await signInAsTestUser(page);
      await page.goto("/projects/prj_01kc7v2m3n4p5q6r7s8t9v0w1z");
      const f = messages.projects.form;
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "Bhadla Phase 2",
      );
      await expect(page).toHaveTitle(pageTitle(messages.projects.edit.title));
      await expect(page.getByRole("textbox", { name: f.name })).toHaveValue(
        "Bhadla Phase 2",
      );
      await expect(page.getByRole("textbox", { name: f.notes })).toHaveValue(
        "Land survey due in January.",
      );
      await expectNoSidewaysScroll(page);
      await expectAccessible(page);
    });

    test("a mistyped project ID is not found", async ({ page }) => {
      await signInAsTestUser(page);
      await page.goto("/projects/prj_not-an-id");
      await expect(
        page.getByRole("heading", { name: messages.projects.edit.notFound }),
      ).toBeVisible();
      await expectNoSidewaysScroll(page);
      await expectAccessible(page);
    });

    test("an unknown address is a 404 with a way home", async ({ page }) => {
      const response = await page.goto("/no-such-page");
      expect(response?.status()).toBe(404);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        messages.states.pageNotFound,
      );
      await expectNoSidewaysScroll(page);
      await expectAccessible(page);
      await page.getByRole("link", { name: messages.states.goHome }).click();
      await expect(page).toHaveURL("/");
    });
  });
}

test("the footer's theme switch sets the theme and keeps it", async ({
  page,
}) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  const themes = footer.getByRole("radiogroup", { name: messages.theme.label });
  const dark = themes.getByRole("radio", { name: messages.theme.dark });
  // Each option is an icon; its word is there for screen readers. A person
  // clicks the segment, which is the radio's label.
  await footer
    .locator("label")
    .filter({ has: page.getByRole("radio", { name: messages.theme.dark }) })
    .click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(dark).toBeChecked();
  // The brand links home.
  await expect(
    page.getByRole("link", { name: messages.app.name }),
  ).toHaveAttribute("href", "/");
  // On reload ThemeScript sets it from the head, before React runs.
  await page.goto("/", { waitUntil: "commit" });
  await page.waitForSelector("body", { state: "attached" });
  expect(
    await page.evaluate(() => document.documentElement.dataset.theme),
  ).toBe("dark");
});

test("the skip link passes the bar to the page", async ({ page }) => {
  await page.goto("/");
  const skip = page.getByRole("link", { name: messages.nav.skipToContent });
  // Hidden until a keyboard reaches it; it is the first thing it reaches.
  await expect(skip).not.toBeInViewport();
  await page.keyboard.press("Tab");
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
});

test("a signed-out visit to an app page goes to sign-in", async ({ page }) => {
  await setupClerkTestingToken({ page });
  await page.goto("/account");
  await expect(page).toHaveURL(/\/sign-in\?redirect_url=.*%2Faccount/);
  await page.goto("/projects");
  await expect(page).toHaveURL(/\/sign-in\?redirect_url=.*%2Fprojects/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    messages.signIn.title,
  );
});

test("the public Nav offers sign-in and a new account", async ({ page }) => {
  await setupClerkTestingToken({ page });
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: messages.nav.main });
  await nav.getByRole("link", { name: messages.nav.signUp }).click();
  await expect(page).toHaveURL("/sign-up");
  await page.goto("/");
  await nav.getByRole("link", { name: messages.nav.signIn }).click();
  await expect(page).toHaveURL("/sign-in");
});
