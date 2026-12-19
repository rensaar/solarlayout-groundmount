// POC (issue 65): pictures of the 2 map pages, to compare the copied map with
// the library's, and every console message and worker they cause.
import { writeFileSync } from "node:fs";
import { setupClerkTestingToken } from "@clerk/testing/playwright";
import { expect, test, type Page } from "@playwright/test";
import { expectImagery, imageryRequests, useTheme } from "./helpers";
import { signInAsTestUser } from "./test-user";

const OUT = process.env.POC_OUT ?? "";
test.skip(!OUT, "only for the POC");
test.describe.configure({ mode: "parallel", timeout: 90_000 });

async function settled(page: Page) {
  let last = await page.screenshot();
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(400);
    const now = await page.screenshot();
    if (now.equals(last)) return now;
    last = now;
  }
  throw new Error("the page never settled");
}

const P = "/projects/prj_01kc7v2m3n4p5q6r7s8t9v0w1z";
for (const [name, path] of [
  ["site", `${P}/site`],
  ["review", `${P}/imports/simp_01kc7v2m3n4p5q6r7s8t9v0w1z`],
] as const)
  for (const theme of ["light", "dark"] as const)
    for (const [width, height] of [
      [360, 780],
      [768, 1024],
      [1280, 800],
    ] as const)
      test(`poc ${name} ${theme} ${String(width)}`, async ({ page }) => {
        const log: string[] = [];
        page.on("console", (m) => {
          if (["error", "warning"].includes(m.type()))
            log.push(`${m.type()}: ${m.text().slice(0, 200)}`);
        });
        page.on("pageerror", (e) => log.push(`pageerror: ${e.message}`));
        page.on("worker", (w) => log.push(`worker: ${w.url()}`));
        await page.setViewportSize({ width, height });
        await useTheme(page, theme);
        await setupClerkTestingToken({ page });
        await signInAsTestUser(page);
        const tiles = imageryRequests(page);
        await page.goto(path);
        await expectImagery(tiles);
        const id = `${OUT}/${name}-${theme}-${String(width)}`;
        writeFileSync(`${id}-1.png`, await settled(page));
        // The controls that change on a narrow map, in use.
        await page.getByRole("button", { name: "Map layers" }).click();
        await expect(page.getByRole("menu")).toBeVisible();
        writeFileSync(`${id}-2.png`, await settled(page));
        await page.keyboard.press("Escape");
        await page.getByRole("button", { name: /^Zoom in/ }).click();
        await page.mouse.move(0, 0);
        writeFileSync(`${id}-3.png`, await settled(page));
        writeFileSync(`${id}.log`, log.join("\n"));
      });
