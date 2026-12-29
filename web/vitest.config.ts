import { defineConfig } from "vitest/config";

// Unit tests for logic in the web app: view logic, hooks and formatters. No
// browser and no Next.js server; Playwright shows that pages open (e2e/).
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ["**/*.test.ts"],
    exclude: ["node_modules/**", ".next/**", "e2e/**"],
    environment: "node",
    passWithNoTests: true,
  },
});
