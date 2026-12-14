import { defineConfig } from "vitest/config";

// Unit tests for logic in the web app: view logic, hooks and formatters. No
// browser and no Next.js; pages are tested end to end with Playwright (e2e/).
// The app has no such logic yet, so an empty run passes; the first test file
// makes this suite real.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ["**/*.test.ts"],
    exclude: ["node_modules/**", ".next/**", "e2e/**"],
    environment: "node",
    passWithNoTests: true,
  },
});
