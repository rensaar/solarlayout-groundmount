import { clerk } from "@clerk/testing/playwright";
import type { Page } from "@playwright/test";

/**
 * The shared test user in the Clerk development instance, an admin of its
 * 1 organisation (docs/how-to/sign-in-as-the-test-user.md). A +clerk_test
 * address: Clerk sends no email, and the code is always 424242. Not a
 * secret, and it exists only in the development instance.
 */
export const TEST_USER_EMAIL = "claude+clerk_test@example.com";

/**
 * Signs the page in as the test user through a sign-in token, which needs
 * CLERK_SECRET_KEY (.env). With 1 organisation, Clerk sets it active, so
 * the session has no choose-organization task left to do.
 */
export async function signInAsTestUser(page: Page) {
  await page.goto("/");
  await clerk.signIn({ page, emailAddress: TEST_USER_EMAIL });
}

/**
 * The staff test user in the same instance, whose session carries
 * platformRole staff_admin (docs/how-to/sign-in-as-the-test-user.md).
 */
export const STAFF_USER_EMAIL = "claude-staff+clerk_test@solarlayout.app";

/** Signs the page in as the staff test user, as signInAsTestUser does. */
export async function signInAsStaffUser(page: Page) {
  await page.goto("/");
  await clerk.signIn({ page, emailAddress: STAFF_USER_EMAIL });
}

/**
 * Opens a page of the app as the signed-in person, ready for them to act on.
 * While Clerk loads, it writes its development cookie again. A request sent
 * in between goes without it, and the server takes the person for signed out.
 */
export async function openPage(page: Page, path: string) {
  await page.goto(path);
  await clerk.loaded({ page });
}
