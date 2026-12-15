import { setupClerkTestingToken } from "@clerk/testing/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { clerkAppearance } from "@rensaar/ui/clerk";
import { useTheme } from "./helpers";
import { TEST_USER_EMAIL } from "./test-user";

// Our look on Clerk's forms, not Clerk's behaviour (ADR 035). The look names
// Clerk's elements, so an upgrade that renames one drops its style without an
// error. Each element the library styles must be on its step, with its
// token's value.

type Element = keyof typeof clerkAppearance.elements;
type Frame = keyof typeof clerkAppearance.signIn.elements;
/** Only beside a password, which this app does not ask for. */
type NotShown = "formFieldHintText" | "formFieldSuccessText";
/** The account window, which no form here opens: checked by eye on an upgrade. */
type AccountWindow =
  | "avatarImageActionsUpload"
  | "badge"
  | "button"
  | "formButtonReset"
  | "menuButton"
  | "navbarButton"
  | "navbarButtonIcon"
  | "profileSectionPrimaryButton";
type Look = readonly [property: string, value: string];

const color = (name: string) => `var(--rw-color-${name})`;
const space = (n: number) => `var(--rw-space-${String(n)})`;
const HIDDEN: Look = ["display", "none"];

const frame = {
  rootBox: ["background-color", "transparent"],
  cardBox: ["border-top-left-radius", "0"],
  card: ["row-gap", space(5)],
  header: ["row-gap", space(2)],
  headerTitle: ["font-size", "var(--rw-font-size-2xl)"],
  headerSubtitle: ["color", color("text-muted")],
  main: ["row-gap", space(5)],
  footer: ["margin-top", space(2)],
} satisfies Record<Exclude<Frame, "logoBox">, Look>;

const button = {
  formButtonPrimary: ["background-color", color("brand")],
  buttonArrowIcon: HIDDEN,
} satisfies Partial<Record<Element, Look>>;

const footer = {
  footerAction: ["column-gap", space(1)],
  footerActionLink: ["color", color("brand-text")],
} satisfies Partial<Record<Element, Look>>;

/** The first step of signing in, and of signing up. */
const start = {
  ...button,
  ...footer,
  socialButtonsRoot: ["row-gap", space(2)],
  socialButtons: ["row-gap", space(2)],
  socialButtonsBlockButton: ["background-color", color("surface-raised")],
  socialButtonsBlockButtonText: ["color", color("text-strong")],
  socialButtonsProviderIcon: ["width", "var(--rw-icon-lg)"],
  dividerRow: ["column-gap", space(3)],
  dividerLine: ["background-color", color("border")],
  dividerText: ["color", color("text-muted")],
  form: ["row-gap", space(4)],
  formField: ["row-gap", "var(--rw-field-gap)"],
  formFieldLabel: ["color", color("text-strong")],
  formFieldInput: ["height", "var(--rw-control-lg)"],
  footerActionText: ["color", color("text-muted")],
} satisfies Partial<Record<Element, Look>>;

const startError = {
  formFieldErrorText: ["color", color("danger")],
} satisfies Partial<Record<Element, Look>>;

const code = {
  ...button,
  ...footer,
  identityPreview: ["column-gap", space(2)],
  identityPreviewText: ["color", color("text-strong")],
  identityPreviewEditButton: ["color", color("brand-text")],
  otpCodeField: ["align-self", "flex-start"],
  otpCodeFieldInputs: ["column-gap", space(2)],
  otpCodeFieldInput: ["height", "var(--rw-otp-cell-height)"],
  formResendCodeLink: ["color", color("brand-text")],
} satisfies Partial<Record<Element, Look>>;

const codeError = {
  otpCodeFieldErrorText: ["color", color("danger")],
} satisfies Partial<Record<Element, Look>>;

// Fails the type check when the library styles an element no step checks.
({ ...start, ...startError, ...code, ...codeError }) satisfies Record<
  Exclude<Element, NotShown | AccountWindow>,
  Look
>;

const part = (page: Page, element: string): Locator =>
  page.locator(`.cl-${element}`).first();

/** Each element is there, with what its token resolves to in this theme. */
async function expectLook(page: Page, looks: Record<string, Look>) {
  const expected = await page.evaluate((all) => {
    const probe = document.body.appendChild(document.createElement("div"));
    const values = Object.entries(all).map(([element, [property, value]]) => {
      probe.style.cssText = `${property}: ${value}`;
      const resolved = getComputedStyle(probe).getPropertyValue(property);
      return [element, property, resolved] as const;
    });
    probe.remove();
    return values;
  }, looks);
  for (const [element, property, value] of expected)
    await expect
      .soft(part(page, element), element)
      .toHaveCSS(property, value, { timeout: 2_000 });
}

/** Clerk answers that the code is wrong, without an attempt on the test user. */
async function refuseCodes(page: Page) {
  await page.route(/\/attempt_first_factor/, (route) =>
    route.fulfill({
      status: 422,
      headers: {
        "access-control-allow-origin": new URL(page.url()).origin,
        "access-control-allow-credentials": "true",
      },
      json: {
        errors: [
          {
            code: "form_code_incorrect",
            message: "is incorrect",
            long_message: "Incorrect code",
            meta: { param_name: "code" },
          },
        ],
      },
    }),
  );
}

for (const theme of ["light", "dark"] as const) {
  test(`Clerk's forms have the library's look, ${theme}`, async ({ page }) => {
    await useTheme(page, theme);
    await setupClerkTestingToken({ page });

    await page.goto("/sign-up");
    await expect(part(page, "formButtonPrimary")).toBeVisible();
    await expectLook(page, { ...frame, ...start, logoBox: HIDDEN });

    await page.goto("/sign-in");
    const email = page.locator("input[name=identifier]");
    await expect(email).toBeVisible();
    await expectLook(page, { ...frame, ...start, logoBox: HIDDEN });

    await email.fill("nobody+clerk_test@example.com");
    await email.press("Enter");
    await expect(part(page, "formFieldErrorText")).toBeVisible();
    await expectLook(page, startError);

    await refuseCodes(page);
    await email.fill(TEST_USER_EMAIL);
    await email.press("Enter");
    await expect(part(page, "otpCodeFieldInput")).toBeVisible();
    await expectLook(page, { ...frame, ...code });

    await page.keyboard.type("000000");
    await expect(part(page, "otpCodeFieldErrorText")).toBeVisible();
    await expectLook(page, codeError);
  });
}
