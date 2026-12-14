import { defineConfig, devices } from "@playwright/test";

const PORT = 3200;
const MOCK_API_PORT = 3299;
const baseURL = `http://localhost:${String(PORT)}`;
const apiURL = `http://localhost:${String(MOCK_API_PORT)}`;

/**
 * Pages against a production build, at the design system's 3 reference
 * widths, as in the reference app. Each spec runs in both themes.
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
    {
      name: "mobile",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 360, height: 780 },
        hasTouch: true,
        isMobile: true,
      },
    },
    {
      name: "tablet",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 768, height: 1024 },
      },
    },
    {
      name: "desktop",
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
