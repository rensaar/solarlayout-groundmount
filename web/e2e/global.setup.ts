import { clerkSetup } from "@clerk/testing/playwright";
import { test as setup } from "@playwright/test";

// A Clerk testing token for the run, so the development instance's bot
// protection lets the browser through (Clerk's Playwright guide). It needs
// CLERK_PUBLISHABLE_KEY and CLERK_SECRET_KEY, from .env (make verify).
setup("Clerk testing token", async () => {
  await clerkSetup();
});
