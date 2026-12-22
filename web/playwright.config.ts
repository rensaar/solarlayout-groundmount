import { defineConfig, devices } from "@playwright/test";

// Not the reference app's 3200: a server already on the port is reused, so
// 2 apps that share it would test each other.
const PORT = 3210;
const MOCK_API_PORT = 3219;
const baseURL = `http://localhost:${String(PORT)}`;
/** The mock API, which a test may also call itself. */
export const API_URL = `http://localhost:${String(MOCK_API_PORT)}`;

/** The Esri key the test build carries, so a test can see it on tile requests. */
export const ESRI_TEST_KEY = "e2e-esri-key";

/**
 * Pages against a production build. Key screens run at desktop width in both
 * themes; a test tagged @layout, for a screen whose layout changes with
 * width, also runs at the phone and tablet widths (architecture, "Testing
 * strategy").
 */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // No retries: a flaky test should fail (architecture, "Testing strategy").
  retries: 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    // A Clerk testing token for the run (e2e/global.setup.ts). A setup
    // project, not globalSetup, so its environment reaches the workers.
    { name: "clerk", testMatch: /global\.setup\.ts/ },
    {
      name: "mobile",
      dependencies: ["clerk"],
      grep: /@layout/,
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 360, height: 780 },
        hasTouch: true,
        isMobile: true,
      },
    },
    {
      name: "tablet",
      dependencies: ["clerk"],
      grep: /@layout/,
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 768, height: 1024 },
      },
    },
    {
      name: "desktop",
      dependencies: ["clerk"],
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1280, height: 800 },
      },
    },
  ],
  webServer: [
    {
      // The backend, as contracts/ describe it (e2e/mock-api.ts).
      command: "node e2e/mock-api.ts",
      url: `${API_URL}/v1/build-info`,
      env: { MOCK_API_PORT: String(MOCK_API_PORT) },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `pnpm build && pnpm start --port ${String(PORT)}`,
      url: baseURL,
      // A stand-in key: the real one never reaches a test page, and the
      // tests answer Esri's tile host with a tile they draw (ADR 042).
      env: { API_BASE_URL: API_URL, NEXT_PUBLIC_ESRI_API_KEY: ESRI_TEST_KEY },
      timeout: 180_000,
      reuseExistingServer: !process.env.CI,
    },
  ],
});
