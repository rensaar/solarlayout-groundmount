import AxeBuilder from "@axe-core/playwright";
import {
  type BrowserContext,
  expect,
  type Locator,
  type Page,
} from "@playwright/test";
import { API_URL, ESRI_TEST_KEY } from "../playwright.config";
import { THEME_STORAGE_KEY } from "@rensaar/ui/theme-provider";

/** WCAG 2.2 A and AA, the level the design system holds every screen to. */
export async function expectAccessible(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    results.violations.map(
      (v) => `${v.id}: ${v.help} (${String(v.nodes.length)})`,
    ),
  ).toEqual([]);
}

/** Store a theme choice before any page script runs, as ThemeProvider would. */
export async function useTheme(page: Page, theme: "light" | "dark") {
  await page.addInitScript(([key, t]) => localStorage.setItem(key, t), [
    THEME_STORAGE_KEY,
    theme,
  ] as const);
}

/** Nothing wider than the screen: phones get their own layout. */
export async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

/** The value a description list gives for a term, as a person reads it. */
export function valueOf(scope: Page | Locator, term: string): Locator {
  return scope
    .getByRole("term")
    .filter({ hasText: new RegExp(`^${RegExp.escape(term)}$`) })
    .locator("xpath=following-sibling::dd[1]");
}

/** A project of this test alone, which it can change (e2e/mock-api.ts). */
export const ownProject = () =>
  `prj_0${crypto.randomUUID().replaceAll("-", "").slice(0, 25)}`;

/** Archives a project behind the page's back, as another person would. */
export async function archive(projectId: string) {
  const project = `${API_URL}/v1/projects/${projectId}`;
  const { version } = (await (await fetch(project)).json()) as {
    version: number;
  };
  const answer = await fetch(`${project}/archive`, {
    method: "POST",
    headers: { "If-Match": `"${String(version)}"` },
  });
  expect(answer.status).toBe(200);
}

/** Discards a project's draft behind the page's back, as another person would. */
export async function discardDraft(projectId: string) {
  const draft = projectId.replace("prj_", "simp_");
  const answer = await fetch(`${API_URL}/v1/site-imports/${draft}/discard`, {
    method: "POST",
  });
  expect(answer.status).toBe(200);
}

/** Starts an import in a project behind the page's back, as another person would. */
export async function startDraft(projectId: string) {
  const imports = `${API_URL}/v1/projects/${projectId}/site-imports`;
  const answer = await fetch(imports, { method: "POST" });
  expect(answer.status).toBe(201);
}

/** Brings a project's import to its last step, with obstacles that have no type. */
export async function needsType(projectId: string) {
  const draft = projectId.replace("prj_", "simp_");
  const answer = await fetch(`${API_URL}/stand-in/needs-type/${draft}`, {
    method: "POST",
  });
  expect(answer.status).toBe(204);
}

/** Opens a draft of a project's current site, as Edit site does. */
export async function startEdit(projectId: string) {
  const imports = `${API_URL}/v1/projects/${projectId}/site-imports`;
  const answer = await fetch(imports, {
    method: "POST",
    body: JSON.stringify({ fromCurrentRevision: true }),
  });
  expect(answer.status).toBe(201);
}

const IMAGERY = "https://ibasemaps-api.arcgis.com/**";

/**
 * Answers Esri's imagery with a drawn tile, so a test never reaches Esri,
 * and records each tile address the map asked for.
 */
export function imageryRequests(page: Page | BrowserContext): string[] {
  const asked: string[] = [];
  void page.route(IMAGERY, (route) => {
    asked.push(route.request().url());
    return route.fulfill({ status: 200, contentType: "image/png", body: TILE });
  });
  return asked;
}

/** The map asked for tiles, and each carried the test key: no key, no imagery. */
export async function expectImagery(asked: string[]) {
  await expect.poll(() => asked.length).toBeGreaterThan(0);
  for (const url of asked)
    expect(new URL(url).searchParams.get("token")).toBe(ESRI_TEST_KEY);
}

// A 1-pixel PNG.
const TILE = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);
