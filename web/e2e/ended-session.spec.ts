import { messages } from "../lib/messages";
import { signInAsTestUser, signInToSleep } from "./clerk-stand-in";
import { ownProject } from "./helpers";
import { expect, test } from "./test";

// What a person asked for is carried out, or they are told and keep what they
// typed. A computer that slept wakes with a session token that has ended.
// Clerk replaces it a moment later, and a person may click before that.

const { edit } = messages.projects;
const { signedOut, unreachable, unknown, notLoaded } = messages.notDone;

test("a click with an ended token is carried out", async ({ page }) => {
  const clerk = await signInToSleep(page);
  await page.goto(`/projects/${ownProject()}`);
  const notes = page.getByRole("textbox", { name: /^Notes/ });
  await notes.fill("Survey in March");
  await clerk.sleep();
  await page.getByRole("button", { name: edit.submit }).first().click();
  clerk.back();
  await expect(page.getByText(edit.saved, { exact: true })).toBeVisible();
  await expect(notes).toHaveValue("Survey in March");
});

test("a person whose session ended is told, and keeps what they typed", async ({
  page,
}) => {
  const clerk = await signInToSleep(page);
  await page.goto(`/projects/${ownProject()}`);
  const notes = page.getByRole("textbox", { name: /^Notes/ });
  await notes.fill("Survey in March");
  await clerk.sleep();
  await page.getByRole("button", { name: edit.submit }).first().click();
  await clerk.ended();
  const told = page.getByRole("dialog", { name: signedOut.title });
  await expect(told.getByRole("link")).toHaveAttribute("href", "/sign-in");
  await told.getByRole("button", { name: messages.notDone.stay }).click();
  await expect(notes).toHaveValue("Survey in March");
});

test("a person who waits for Clerk in vain is told", async ({ page }) => {
  await page.clock.install();
  const clerk = await signInToSleep(page);
  await page.goto(`/projects/${ownProject()}`);
  const notes = page.getByRole("textbox", { name: /^Notes/ });
  await notes.fill("Survey in March");
  await clerk.sleep();
  await page.getByRole("button", { name: edit.submit }).first().click();
  await page.clock.runFor("00:11");
  const told = page.getByRole("dialog", { name: unreachable.title });
  await told.getByRole("button", { name: messages.notDone.stay }).click();
  await expect(notes).toHaveValue("Survey in March");
});

test("a link opens its page with an ended token", async ({ page }) => {
  const clerk = await signInToSleep(page);
  await page.goto(`/projects/${ownProject()}`);
  const { title } = messages.equipment.kinds.inverters;
  const link = page.getByRole("link", { name: title }).first();
  await expect(link).toBeVisible();
  await clerk.sleep();
  await link.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(page).toHaveURL("/equipment/inverters");
});

test("a save that fails on its way is told, and can be tried again", async ({
  page,
}) => {
  await signInAsTestUser(page);
  const project = `/projects/${ownProject()}`;
  await page.goto(project);
  const notes = page.getByRole("textbox", { name: /^Notes/ });
  await notes.fill("Survey in March");
  let lost = 0;
  await page.route(`**${project}`, (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    lost += 1;
    return route.abort();
  });
  const save = page.getByRole("button", { name: edit.submit }).first();
  await save.click();
  const told = page.getByRole("dialog", { name: unknown.title });
  await told.getByRole("button", { name: messages.notDone.stay }).click();
  await expect(notes).toHaveValue("Survey in March");
  // The first may have done its work, so the app never sends a second.
  expect(lost).toBe(1);
  await page.unroute(`**${project}`);
  await save.click();
  await expect(page.getByText(edit.saved, { exact: true })).toBeVisible();
});

test("a read that fails is told", async ({ page }) => {
  await signInAsTestUser(page);
  const { panels } = messages.site.page;
  const { download } = messages.site.revisions;
  await page.goto(`/projects/${ownProject()}/site`);
  await page.getByRole("tab", { name: panels.revisions }).click();
  await page.route("**/site", (route) =>
    route.request().method() === "POST" ? route.abort() : route.fallback(),
  );
  await page
    .getByRole("button", { name: download.split("{")[0] })
    .first()
    .click();
  await expect(
    page.getByRole("dialog", { name: notLoaded.title }),
  ).toBeVisible();
});
