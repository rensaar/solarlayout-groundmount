import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import type { BrowserContext, Page, Route } from "@playwright/test";
import { API_URL, baseURL, CLERK_HOST } from "../playwright.config";
import settings from "./clerk-settings.json" with { type: "json" };

// Clerk without Clerk (ADR 051). Clerk's own code runs in the page and on the
// server, unchanged; this file answers what it asks of Clerk's service. A call
// that has no answer here fails the test (e2e/test.ts).

const require = createRequire(import.meta.url);
/** Clerk's browser files, at the versions in package.json. */
const FILES: Record<string, string> = {
  "clerk-js": dirname(require.resolve("@clerk/clerk-js")),
  ui: dirname(require.resolve("@clerk/ui")),
};

interface Person {
  /** Clerk's IDs, which the app never shows. */
  id: string;
  sessionId: string;
  organizationId: string;
  firstName: string;
  lastName: string;
  email: string;
  /** Claims of the session token beside Clerk's own (ADR 027). */
  claims?: Record<string, string>;
}

/** A tenant's admin. */
const TENANT_USER: Person = {
  id: "user_tenant",
  sessionId: "sess_tenant",
  organizationId: "org_tenant",
  firstName: "Asha",
  lastName: "Rao",
  email: "asha@example.com",
};

/** The same person, whose account has no name (e2e/mock-api.ts). */
const NO_NAME_USER: Person = {
  ...TENANT_USER,
  id: "user_no_name",
  firstName: "",
  lastName: "",
};

/** A member of our staff, who may open the admin console (ADR 013). */
const STAFF_USER: Person = {
  id: "user_staff",
  sessionId: "sess_staff",
  organizationId: "org_staff",
  firstName: "Ravi",
  lastName: "Menon",
  email: "ravi@example.com",
  claims: { platformRole: "staff_admin" },
};

/** The email address that has an account, for a test of the sign-in form. */
export const KNOWN_EMAIL = TENANT_USER.email;

const HOUR = 3600;
const seconds = () => Math.floor(Date.now() / 1000);

/** A session token as Clerk writes version 2 of it, signed with the run's key. */
async function sessionToken(
  person: Person,
  now: number,
  life = HOUR,
): Promise<string> {
  const answer = await fetch(`${API_URL}/stand-in/session-token`, {
    method: "POST",
    body: JSON.stringify({
      v: 2,
      iss: `https://${CLERK_HOST}`,
      azp: baseURL,
      sub: person.id,
      sid: person.sessionId,
      sts: "active",
      iat: now,
      nbf: now - 10,
      exp: now + life,
      fva: [0, -1],
      o: { id: person.organizationId, rol: "admin", slg: "stand-in" },
      ...person.claims,
    }),
  });
  return answer.text();
}

/** Clerk's answers, which carry the cookies' permission as its service does. */
const json = (route: Route, body: object, status = 200) =>
  route.fulfill({
    status,
    headers: {
      "access-control-allow-origin": baseURL,
      "access-control-allow-credentials": "true",
    },
    json: body,
  });

const clerk = (path: string) => (url: URL) =>
  url.hostname === CLERK_HOST && url.pathname.startsWith(path);

/** Answers what every page asks of Clerk: its files, its settings, and that nobody is signed in. */
export async function standInForClerk(context: BrowserContext) {
  await context.route(clerk("/npm/@clerk/"), (route) => {
    const { pathname } = new URL(route.request().url());
    const [, name = "", file = ""] =
      /^\/npm\/@clerk\/([^@]+)@[^/]+\/dist\/(.+)$/.exec(pathname) ?? [];
    const folder = FILES[name];
    if (folder === undefined) return route.fallback();
    return route.fulfill({
      contentType: "text/javascript",
      headers: { "access-control-allow-origin": "*" },
      body: readFileSync(join(folder, file)),
    });
  });
  // The organisation's logo and the icon of each way to sign in.
  await context.route("https://img.clerk.com/**", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"/>',
    }),
  );
  await context.route(clerk("/v1/environment"), (route) =>
    json(route, settings),
  );
  await context.route(clerk("/v1/client"), (route) =>
    new URL(route.request().url()).pathname === "/v1/client"
      ? json(route, { response: null, client: null })
      : route.fallback(),
  );
}

async function signIn(page: Page, person: Person, life = HOUR) {
  const now = seconds();
  const jwt = await sessionToken(person, now, life);
  const token = { object: "token", jwt };
  const session = sessionOf(person, token, now);
  const context = page.context();
  await context.route(clerk("/v1/client"), (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/v1/client")
      return json(route, { response: clientOf(session), client: null });
    if (pathname.endsWith("/tokens")) return json(route, token);
    if (pathname.endsWith("/touch"))
      return json(route, { response: session, client: clientOf(session) });
    return route.fallback();
  });
  await context.addCookies([
    { name: "__session", value: jwt, url: baseURL },
    { name: "__client_uat", value: String(now), url: baseURL },
  ]);
}

/**
 * Signs a tenant's admin in, then lets the session token end while Clerk's
 * service is out of reach, as when the computer slept. `sleep` ends the token
 * of the page that is open. Then Clerk is `back`, or says that the session
 * `ended`.
 */
export async function signInToSleep(page: Page) {
  const context = page.context();
  let wake: (answer: "back" | "ended") => void = () => {};
  const woken = new Promise<"back" | "ended">((resolve) => (wake = resolve));
  const cookie = async (now: number, life: number) => {
    const value = await sessionToken(TENANT_USER, now, life);
    await context.addCookies([{ name: "__session", value, url: baseURL }]);
    return value;
  };
  await signIn(page, TENANT_USER, 1);
  await context.route(clerk("/v1/client/sessions"), async (route) => {
    if ((await woken) === "back")
      return json(route, {
        object: "token",
        jwt: await sessionToken(TENANT_USER, seconds()),
      });
    return json(
      route,
      { errors: [{ code: "authentication_invalid", message: "Signed out" }] },
      401,
    );
  });
  // Clerk repairs an ended token as a page loads: the page redirects to its
  // service, which sets a new one and leads back. Playwright cannot answer the
  // address of a redirect, so this answers the page's request in its place.
  await context.route(
    (url) => url.origin === baseURL,
    async (route) => {
      if (route.request().resourceType() !== "document")
        return route.fallback();
      const answer = await route.fetch({ maxRedirects: 0 });
      if (!answer.headers().location?.includes("/v1/client/handshake"))
        return route.fulfill({ response: answer });
      await cookie(seconds(), HOUR);
      const location = route.request().url();
      return route.fulfill({ status: 307, headers: { location } });
    },
  );
  return {
    sleep: async () => {
      const value = String(seconds() - 120);
      await context.addCookies([{ name: "__client_uat", value, url: baseURL }]);
      await cookie(seconds() - 90, 60);
    },
    back: () => wake("back"),
    ended: async () => {
      await context.unroute(clerk("/v1/client"));
      await context.route(clerk("/v1/client"), (route) =>
        new URL(route.request().url()).pathname === "/v1/client"
          ? json(route, { response: null, client: null })
          : route.fallback(),
      );
      wake("ended");
    },
  };
}

/** Signs the page in as a tenant's admin. */
export const signInAsTestUser = (page: Page) => signIn(page, TENANT_USER);

/** Signs the page in as a tenant's admin whose account has no name. */
export const signInWithNoName = (page: Page) => signIn(page, NO_NAME_USER);

/** Signs the page in as a member of our staff. */
export const signInAsStaffUser = (page: Page) => signIn(page, STAFF_USER);

const clientOf = (session: ReturnType<typeof sessionOf>) => ({
  object: "client",
  id: "client_stand_in",
  sessions: [session],
  sign_in: null,
  sign_up: null,
  last_active_session_id: session.id,
  created_at: session.created_at,
  updated_at: session.updated_at,
});

function sessionOf(person: Person, token: object, now: number) {
  const at = now * 1000;
  const times = { created_at: at, updated_at: at };
  const name = {
    first_name: person.firstName,
    last_name: person.lastName,
    has_image: false,
    image_url: "",
  };
  const email = {
    object: "email_address",
    id: `idn_${person.id}`,
    email_address: person.email,
    verification: { status: "verified", strategy: "email_code" },
    linked_to: [],
  };
  const organization = {
    object: "organization",
    id: person.organizationId,
    name: "Example Solar",
    slug: "stand-in",
    has_image: false,
    image_url: "",
    public_metadata: {},
    ...times,
  };
  return {
    object: "session",
    id: person.sessionId,
    status: "active",
    expire_at: at + 24 * HOUR * 1000,
    abandon_at: at + 48 * HOUR * 1000,
    last_active_at: at,
    last_active_organization_id: person.organizationId,
    last_active_token: token,
    factor_verification_age: [0, -1],
    actor: null,
    tasks: null,
    public_user_data: {
      ...name,
      identifier: person.email,
      user_id: person.id,
    },
    user: {
      object: "user",
      id: person.id,
      ...name,
      primary_email_address_id: email.id,
      email_addresses: [email],
      phone_numbers: [],
      web3_wallets: [],
      external_accounts: [],
      enterprise_accounts: [],
      passkeys: [],
      organization_memberships: [
        {
          object: "organization_membership",
          id: `orgmem_${person.id}`,
          role: "org:admin",
          role_name: "Admin",
          permissions: [],
          public_metadata: {},
          organization,
          ...times,
        },
      ],
      public_metadata: {},
      unsafe_metadata: {},
      ...times,
    },
    ...times,
  };
}

/** Answers the sign-in form: 1 address has an account, and every code is wrong. */
export async function answerSignIn(page: Page) {
  const refuse = (route: Route, code: string, message: string, param: string) =>
    json(
      route,
      {
        errors: [
          {
            code,
            message,
            long_message: message,
            meta: { param_name: param },
          },
        ],
      },
      422,
    );
  const started = {
    object: "sign_in",
    id: "sia_stand_in",
    status: "needs_first_factor",
    identifier: KNOWN_EMAIL,
    supported_identifiers: ["email_address"],
    supported_first_factors: [
      {
        strategy: "email_code",
        email_address_id: "idn_stand_in",
        safe_identifier: KNOWN_EMAIL,
        primary: true,
      },
    ],
    supported_second_factors: null,
    first_factor_verification: {
      status: "unverified",
      strategy: "email_code",
      attempts: 0,
      expire_at: Date.now() + HOUR * 1000,
    },
    second_factor_verification: null,
    user_data: null,
    created_session_id: null,
  };
  await page.route(clerk("/v1/client/sign_ins"), (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname.endsWith("/attempt_first_factor"))
      return refuse(route, "form_code_incorrect", "Incorrect code", "code");
    const asked = new URLSearchParams(route.request().postData() ?? "");
    if (
      pathname.endsWith("/sign_ins") &&
      asked.get("identifier") !== KNOWN_EMAIL
    )
      return refuse(
        route,
        "form_identifier_not_found",
        "No account has this address",
        "identifier",
      );
    return json(route, { response: started, client: null });
  });
}
