import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import type { BrowserContext, Page, Route } from "@playwright/test";
import { API_URL, baseURL, CLERK_HOST } from "../playwright.config";

// Clerk without Clerk (ADR 051). Clerk's own code runs in the page and on the
// server, unchanged; this file answers what it asks of Clerk's service. A call
// that has no answer here fails the test (e2e/test.ts).

const require = createRequire(import.meta.url);
/** Clerk's browser files, at the versions in package.json. */
const FILES: Record<string, string> = {
  "clerk-js": dirname(require.resolve("@clerk/clerk-js")),
  ui: dirname(require.resolve("@clerk/ui")),
};

/** A tenant's admin, with Clerk's IDs, which the app never shows. */
const PERSON = {
  id: "user_tenant",
  sessionId: "sess_tenant",
  organizationId: "org_tenant",
  firstName: "Asha",
  lastName: "Rao",
  email: "asha@example.com",
};

const HOUR = 3600;

/** A session token as Clerk writes version 2 of it, signed with the run's key. */
async function sessionToken(now: number): Promise<string> {
  const answer = await fetch(`${API_URL}/stand-in/session-token`, {
    method: "POST",
    body: JSON.stringify({
      v: 2,
      iss: `https://${CLERK_HOST}`,
      azp: baseURL,
      sub: PERSON.id,
      sid: PERSON.sessionId,
      sts: "active",
      iat: now,
      nbf: now - 10,
      exp: now + HOUR,
      fva: [0, -1],
      o: { id: PERSON.organizationId, rol: "admin", slg: "stand-in" },
    }),
  });
  return answer.text();
}

/** The settings of our Clerk instance that its pages read: an email code, and an organisation. */
const SETTINGS = {
  auth_config: { object: "auth_config", single_session_mode: true },
  display_config: {
    object: "display_config",
    application_name: "SolarLayout",
    preferred_sign_in_strategy: "otp",
  },
  user_settings: {
    attributes: {
      email_address: {
        enabled: true,
        required: true,
        used_for_first_factor: true,
        first_factors: ["email_code"],
        verifications: ["email_code"],
        verify_at_sign_up: true,
      },
    },
    sign_in: { second_factor: { required: false } },
    sign_up: { mode: "public", progressive: true },
    social: {},
  },
  organization_settings: { enabled: true, force_organization_selection: true },
};

/** Clerk's answers, which carry the cookies' permission as its service does. */
const json = (route: Route, body: object) =>
  route.fulfill({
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
  // The organisation's logo.
  await context.route("https://img.clerk.com/**", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"/>',
    }),
  );
  await context.route(clerk("/v1/environment"), (route) =>
    json(route, SETTINGS),
  );
  await context.route(clerk("/v1/client"), (route) =>
    new URL(route.request().url()).pathname === "/v1/client"
      ? json(route, { response: null, client: null })
      : route.fallback(),
  );
}

/** Signs the page in as a tenant's admin. */
export async function signIn(page: Page) {
  const now = Math.floor(Date.now() / 1000);
  const jwt = await sessionToken(now);
  const session = sessionOf({ object: "token", jwt }, now);
  const context = page.context();
  const client = clientOf(session);
  await context.route(clerk("/v1/client"), (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/v1/client")
      return json(route, { response: client, client: null });
    if (pathname.endsWith("/touch"))
      return json(route, { response: session, client });
    return route.fallback();
  });
  await context.addCookies([
    { name: "__session", value: jwt, url: baseURL },
    { name: "__client_uat", value: String(now), url: baseURL },
  ]);
}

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

function sessionOf(token: object, now: number) {
  const at = now * 1000;
  const times = { created_at: at, updated_at: at };
  const name = {
    first_name: PERSON.firstName,
    last_name: PERSON.lastName,
    has_image: false,
    image_url: "",
  };
  const email = {
    object: "email_address",
    id: `idn_${PERSON.id}`,
    email_address: PERSON.email,
    verification: { status: "verified", strategy: "email_code" },
    linked_to: [],
  };
  const organization = {
    object: "organization",
    id: PERSON.organizationId,
    name: "Example Solar",
    slug: "stand-in",
    has_image: false,
    image_url: "",
    public_metadata: {},
    ...times,
  };
  return {
    object: "session",
    id: PERSON.sessionId,
    status: "active",
    expire_at: at + 24 * HOUR * 1000,
    abandon_at: at + 48 * HOUR * 1000,
    last_active_at: at,
    last_active_organization_id: PERSON.organizationId,
    last_active_token: token,
    factor_verification_age: [0, -1],
    actor: null,
    tasks: null,
    public_user_data: {
      ...name,
      identifier: PERSON.email,
      user_id: PERSON.id,
    },
    user: {
      object: "user",
      id: PERSON.id,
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
          id: `orgmem_${PERSON.id}`,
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
