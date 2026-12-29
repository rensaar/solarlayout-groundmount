import AxeBuilder from "@axe-core/playwright";
import { messages, pageTitle } from "../lib/messages";
import { signIn } from "./clerk-stand-in";
import { expect, type Page, test } from "./test";

// The 6 browser tests of ADR 060. They show that the parts work together: the
// build, React, Clerk's code, the map and the API's contract. A rule is tested
// in Vitest or in the backend, and a whole journey on staging. A new test here
// needs a yes from the DDD session.

// The contract's examples, which e2e/mock-api.ts answers with: a project with
// a site, and 1 whose import of a corrected file is ready to save.
const PROJECT = "/projects/prj_01kc7v2m3n4p5q6r7s8t9v0w1z";
const CORRECTED = "/projects/prj_01kc7v2m3n4p5q6r7s8t9v0w2a";
const REVIEW = `${CORRECTED}/imports/simp_01kc7v2m3n4p5q6r7s8t9v0w2a`;

/** WCAG 2.2 A and AA, the level the design system holds every screen to. */
async function expectAccessible(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

test("the home page opens", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    messages.home.title,
  );
  expect(errors).toEqual([]);
});

test("a signed-out visit to an app page goes to sign-in", async ({ page }) => {
  await page.goto("/projects");
  await expect(page).toHaveURL(/\/sign-in\?redirect_url=.*%2Fprojects/);
});

test("the project page opens with its data", async ({ page }) => {
  await signIn(page);
  await page.goto(PROJECT);
  const { edit, form } = messages.projects;
  await expect(page).toHaveTitle(pageTitle(edit.title));
  await expect(page.getByRole("textbox", { name: form.name })).toHaveValue(
    "Bhadla Phase 2",
  );
  await expectAccessible(page);
});

test("an import goes from its review to a saved site", async ({ page }) => {
  await signIn(page);
  await page.goto(REVIEW);
  const { edit, open, wizard } = messages.site;
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(
    wizard.changes.title,
  );
  await expectAccessible(page);
  await page.getByRole("button", { name: edit.save, exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${CORRECTED}\\?confirmed=`));
  await expect(page.getByRole("link", { name: open })).toBeVisible();
});

test("the site page opens with its map", async ({ page, imagery }) => {
  await signIn(page);
  await page.goto(`${PROJECT}/site`);
  await expect(page).toHaveTitle(pageTitle(messages.site.page.title));
  await expect(page.getByRole("application")).toBeVisible();
  await expect(page.getByText("P1", { exact: true }).first()).toBeVisible();
  await expect.poll(() => imagery.length).toBeGreaterThan(0);
  await expectAccessible(page);
});

test("a save that fails keeps what the person typed", async ({ page }) => {
  await signIn(page);
  await page.goto(PROJECT);
  const { notDone, projects } = messages;
  const notes = page.getByRole("textbox", { name: projects.form.notes });
  await notes.fill("Survey in March");
  await page.route(`**${PROJECT}`, (route) => route.abort());
  await page.getByRole("button", { name: projects.edit.submit }).click();
  await page
    .getByRole("dialog", { name: notDone.unknown.title })
    .getByRole("button", { name: notDone.stay })
    .click();
  await expect(notes).toHaveValue("Survey in March");
});
