import { defineConfig, devices } from "@playwright/test";

// Not the reference app's 3200: a server already on the port is reused, so
// 2 apps that share it would test each other.
const PORT = 3210;
const MOCK_API_PORT = 3219;
export const baseURL = `http://localhost:${String(PORT)}`;
/** The mock API, which also signs a test's session token. */
export const API_URL = `http://localhost:${String(MOCK_API_PORT)}`;

/** Where the test build looks for Clerk: a host that does not exist (ADR 051). */
export const CLERK_HOST = "clerk.stand-in.invalid";

/** The Esri key the test build carries, so a test can see it on tile requests. */
export const ESRI_TEST_KEY = "e2e-esri-key";

/** The 6 browser tests of ADR 060, against a production build, at 1 screen size. */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // No retries: a flaky test should fail (architecture, "Testing strategy").
  retries: 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    ...devices["Desktop Chrome"],
    viewport: { width: 1280, height: 800 },
    baseURL,
    trace: "retain-on-failure",
  },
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
      env: {
        API_BASE_URL: API_URL,
        // A folder of its own: these stand-in keys are built into the app, so
        // no other server may ever start from this build.
        NEXT_DIST_DIR: ".next-e2e",
        // The real key never reaches a test page, and the tests answer Esri's
        // tile host with a tile they draw (ADR 042).
        NEXT_PUBLIC_ESRI_API_KEY: ESRI_TEST_KEY,
        // Keys of the production type: with a development key, Clerk's script
        // deletes 2 of its cookies now and then, and writes them again.
        NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: `pk_live_${btoa(`${CLERK_HOST}$`)}`,
        CLERK_SECRET_KEY: "sk_live_stand_in",
        // Where the server reads the public key of the run's session tokens.
        CLERK_API_URL: API_URL,
      },
      timeout: 180_000,
      reuseExistingServer: !process.env.CI,
    },
  ],
});
