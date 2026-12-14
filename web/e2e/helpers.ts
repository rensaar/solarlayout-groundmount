import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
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
