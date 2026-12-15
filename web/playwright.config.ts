import { defineConfig, devices } from "@playwright/test";

// Not the reference app's 3200: a server already on the port is reused, so
// 2 apps that share it would test each other.
const PORT = 3210;
const MOCK_API_PORT = 3219;
const baseURL = `http://localhost:${String(PORT)}`;
const apiURL = `http://localhost:${String(MOCK_API_PORT)}`;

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
      url: `${apiURL}/v1/build-info`,
      env: { MOCK_API_PORT: String(MOCK_API_PORT) },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `pnpm build && pnpm start --port ${String(PORT)}`,
      url: baseURL,
      env: { API_BASE_URL: apiURL },
      timeout: 180_000,
      reuseExistingServer: !process.env.CI,
    },
  ],
});
