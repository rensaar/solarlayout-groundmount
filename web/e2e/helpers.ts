import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page } from "@playwright/test";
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
    .filter({ hasText: new RegExp(`^${term}$`) })
    .locator("xpath=following-sibling::dd[1]");
}
