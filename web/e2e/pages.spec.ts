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

// Key screens: each loads in the chosen theme with its h1 and title, shows
// the API's data, and axe passes. Clerk's own sign-in form is not tested
// here: it is Clerk's markup. Signed-in pages use the development instance
// in .env, with a testing token (e2e/global.setup.ts).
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
      await expectAccessible(page);
      expect(errors).toEqual([]);
    });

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
      await expectAccessible(page);
    });

    test("/equipment/pv-modules lists both catalogs' modules", async ({
      page,
    }) => {
      await signInAsTestUser(page);
      await page.goto("/equipment/pv-modules");
      const e = messages.equipment;
      const k = e.kinds["pv-modules"];
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(k.title);
      await expect(page).toHaveTitle(pageTitle(k.title));
      // The organisation's catalog opens first; the global one is a tab.
      const tabs = page.getByRole("tablist", { name: e.catalogs.label });
      await expect(
        tabs.getByRole("tab", { name: e.catalogs.tenant }),
      ).toHaveAttribute("aria-selected", "true");
      await expect(
        tabs.getByRole("tab", { name: e.catalogs.global }),
      ).toBeVisible();
      // The contract's example, served by e2e/mock-api.ts.
      await expect(
        page
          .getByRole("link", { name: "144HC-585 M10 NTYP SL Bifacial" })
          .filter({ visible: true }),
      ).toHaveAttribute(
        "href",
        "/equipment/pv-modules/modl_01kc7v2m3n4p5q6r7s8t9v0w1z",
      );
      // The example's role may import; the next page keeps the catalog.
      await expect(page.getByRole("link", { name: k.import })).toBeVisible();
      const pager = page
        .getByRole("navigation", { name: e.list.pages })
        .filter({ visible: true });
      await expect(
        pager.getByRole("link", { name: e.list.nextPage }),
      ).toHaveAttribute(
        "href",
        "/equipment/pv-modules?catalog=tenant&cursor=AZ0sXgnL7xqm5mSFpwVJhQ",
      );
      await expectAccessible(page);
    });

    test("/equipment/inverters/{id} shows the spec and its source file", async ({
      page,
    }) => {
      await signInAsTestUser(page);
      await page.goto("/equipment/inverters/invrt_01kc7v2m3n4p5q6r7s8t9v0w1z");
      const e = messages.equipment;
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "CPS SCH350KTL-DO/US-800",
      );
      await expect(page).toHaveTitle(pageTitle(e.kinds.inverters.one));
      const spec = page.getByRole("region", { name: e.detail.spec });
      await expect(valueOf(spec, e.spec.inverter.nominalAcPower)).toContainText(
        "350",
      );
      await expect(valueOf(spec, e.spec.inverter.mpptCount)).toHaveText("15");
      await expect(valueOf(spec, e.detail.digest)).toContainText(
        "c1452e6159912aa398970d71c69e5cd50f970b39e503395ed76731b2d5eb603a",
      );
      // The organisation's own item, and the example's role may change it.
      await expect(
        page.getByRole("button", { name: e.detail.replace }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: e.kinds.inverters.archive }),
      ).toBeVisible();
      await expectAccessible(page);
    });

    test("/equipment/pv-modules/import takes 1 PAN file", async ({ page }) => {
      await signInAsTestUser(page);
      await page.goto("/equipment/pv-modules/import");
      const k = messages.equipment.kinds["pv-modules"];
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        k.import,
      );
      await expect(page).toHaveTitle(pageTitle(k.import));
      await expect(page.locator('input[type="file"]')).toHaveAttribute(
        "accept",
        k.accept,
      );
      await expectAccessible(page);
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
});

test("an unknown address is a 404 with a way home", async ({ page }) => {
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    messages.states.pageNotFound,
  );
  await expectAccessible(page);
  await page.getByRole("link", { name: messages.states.goHome }).click();
  await expect(page).toHaveURL("/");
});

test("a mistyped project ID is not found", async ({ page }) => {
  await setupClerkTestingToken({ page });
  await signInAsTestUser(page);
  await page.goto("/projects/prj_not-an-id");
  await expect(
    page.getByRole("heading", { name: messages.projects.edit.notFound }),
  ).toBeVisible();
});

// The screens whose layout changes with width: the project list (a record
// list on phones, a table from tablet up), the project form, and the
// equipment list and item, whose tables become record lists on phones.
for (const path of [
  "/projects",
  "/projects/prj_01kc7v2m3n4p5q6r7s8t9v0w1z",
  "/equipment/pv-modules",
  "/equipment/pv-modules/modl_01kc7v2m3n4p5q6r7s8t9v0w1z",
]) {
  test(`${path} fits the width @layout`, async ({ page }) => {
    await setupClerkTestingToken({ page });
    await signInAsTestUser(page);
    await page.goto(path);
    await expect(
      page
        .getByRole("link", { name: "Bhadla Phase 2" })
        .or(page.getByRole("textbox", { name: messages.projects.form.name }))
        .or(page.getByRole("link", { name: "144HC-585 M10 NTYP SL Bifacial" }))
        .or(
          page.getByRole("heading", { name: "144HC-585 M10 NTYP SL Bifacial" }),
        )
        .filter({ visible: true })
        .first(),
    ).toBeVisible();
    await expectNoSidewaysScroll(page);
  });
}
