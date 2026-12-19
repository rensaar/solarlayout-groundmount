import path from "node:path";
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

// Unit tests for logic, in jsdom, and the stories as tests, in Chromium, with
// axe failing on any violation (.storybook/preview.tsx).

// No test uses the network, whatever this machine has set. Storybook hands its
// variables to the stories, so this one is cleared before that.
process.env.STORYBOOK_MAP_TILES = "";

const configDir = path.join(import.meta.dirname, ".storybook");

// A headless browser draws maps on the processor, so the stories run 1 page at
// a time: side by side, they starve whatever waits on a timer. They ask for
// less motion, so the map jumps where it would fly. In dark only the stories
// tagged "in-dark" run: the rest of a map story is the same in either theme,
// and the library measures the map's colours in both.
const stories = (theme: "light" | "dark", order: number) => ({
  plugins: [
    storybookTest({
      configDir,
      storybookScript: "pnpm storybook",
      initialGlobals: { theme },
      tags: { include: [theme === "dark" ? "in-dark" : "test"] },
    }),
  ],
  test: {
    name: `stories-${theme}`,
    sequence: { groupOrder: order },
    maxWorkers: 1,
    browser: {
      enabled: true,
      provider: playwright({ contextOptions: { reducedMotion: "reduce" } }),
      headless: true,
      instances: [{ browser: "chromium" as const }],
    },
  },
});

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "unit",
          include: ["src/**/*.test.{ts,tsx}"],
          environment: "jsdom",
        },
      },
      stories("light", 1),
      stories("dark", 2),
    ],
  },
});
