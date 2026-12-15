# Verify phase 2 by hand

Phase 2 added sign-in and tenants. Clerk signs people in. The backend checks each session token, and on a caller's first request it records their user, their organisation's tenant and their membership. It writes an audit entry and an outbox event in the same transaction as each change. The web app gained the sign-in and sign-up pages and an account page that shows the caller's IDs. This walkthrough shows each part running on your machine in about 15 minutes. Each step gives the command or address and what you should see; the values come from a run on 14 Dec 2026.

## Before you start

- Phase 1's walkthrough works on this machine ([verify-phase-1.md](verify-phase-1.md)).
- `.env` has the 4 Clerk values ([the Clerk section of the development guide](../../DEVELOPMENT.md#clerk)).
- You can sign in as the shared test user ([sign-in-as-the-test-user.md](sign-in-as-the-test-user.md)): `claude+clerk_test@example.com`, code `424242`.

## 1. Start everything

```bash
make dev
```

Wait for `Started SolarLayoutApplicationKt` and `Ready`.

## 2. Signed out, the API refuses

```bash
curl -i http://localhost:8080/v1/me
```

`401`, `Content-Type: application/problem+json`, `"title":"Sign-in required"`, and the header `WWW-Authenticate: Bearer`. A made-up token gets the same answer:

```bash
curl -i -H "Authorization: Bearer not-a-token" http://localhost:8080/v1/me
```

The staff API at `/v1/admin/tenants/{tenantId}` answers `401` too. `/v1/build-info` stays open.

## 3. Signed out, the web app sends you to sign in

Open <http://localhost:3000>. The top bar now has **Sign in** and **Create account**.

Open <http://localhost:3000/account>. The proxy sends you to `/sign-in`, with `redirect_url` naming `/account`. The top bar holds the brand only: the page is the way in, and the form links to the other one. The form is Clerk's, in the library's look (`clerkAppearance` from `@rensaar/ui/clerk`, ADR 035):

- Inter for all text, and small rounded corners on the fields and buttons;
- the brand blue on the 1 primary button, white fields with a thin edge, no animation between steps;
- the heading **Sign in** and the line under it come from `web/messages/en.json`.

Switch the theme in the footer: the form follows it, with no second set of styles.

## 4. Sign in, and see your IDs

On `/sign-in`, enter `claude+clerk_test@example.com`, press **Continue**, and enter `424242`. Clerk returns to `/account`, in the App shell: the sidebar on the left, Clerk's account menu at its foot.

The page shows 2 tables, read from `GET /v1/me` with the session token:

| You     |                                  |
| ------- | -------------------------------- |
| Name    | Claude Tester                    |
| Email   | `claude+clerk_test@example.com`  |
| User ID | `usr_01m9tf2aw1eryv6vk1452azmz0` |

| Organisation    |                                  |
| --------------- | -------------------------------- |
| Name            | Claude Test Organization         |
| Organisation ID | `ten_01m9tf2bacee08y4kbxk3sa1s7` |
| Role            | Admin                            |

Your IDs differ: each database gets its own. The user belongs to 1 organisation, so Clerk makes it active and skips the "choose organisation" step.

## 5. What the first request wrote

```bash
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select idp_ref, email from user_account" -c "select idp_ref, name from tenant" -c "select role from membership" -c "select action, target_id from audit_log order by occurred_at" -c "select event_type from outbox order by occurred_at"'
```

- `user_account`: 1 row, the Clerk user ID (`user_3NT4xKxmB86JqtNfmUzd5oBl48X`), `claude+clerk_test@example.com`.
- `tenant`: 1 row, the Clerk organisation ID (`org_3NT51xbeS6KfSWx8DVPUyDGcXzt`), `Claude Test Organization`.
- `membership`: 1 row, `admin`.
- `audit_log`: `user.provisioned`, `tenant.provisioned` and `membership.provisioned`, each naming the `usr_` or `ten_` ID.
- `outbox`: the same 3 events, with `published_at` empty. Phase 6 adds the relay that publishes them.

Reload `/account`: the IDs stay the same, and no new rows appear.

## 6. The exit tests

The cross-tenant isolation test and the staff-only test run against real Postgres through Testcontainers:

```bash
./backend/gradlew -p backend :tenancy-adapter-persistence:test --tests '*TenantIsolationTest' :bootstrap:test --tests '*IdentityAndTenancyTest' --rerun
```

`BUILD SUCCESSFUL`, 10 tests:

- `TenantIsolationTest` (5): a tenant reads its own memberships and none of another's; cannot write into another tenant; with no tenant in scope nothing is read or written.
- `IdentityAndTenancyTest` (5): no token is refused; a first sign-up gets `usr_` and `ten_` IDs and a second request finds them; callers in 2 organisations see only their own tenant; a second member joins the existing tenant; the admin API answers `403` to a tenant admin and `200` to staff.

The tests sign tokens with their own key. A real staff user needs `platformRole: staff_admin` in their Clerk public metadata, which nobody has yet.

## 7. The guardrails

```bash
make verify
```

It passes. Phase 2 added 3 kinds of check:

- **Architecture:** a class in an `application` package that declares `invoke` is a use case and must extend `UseCase`, so its permission check cannot be skipped ([ADR 026](../adr/026-permission-checks-in-use-cases.md)). Spring Modulith checks that contexts reach each other only through `application` and `domain`.
- **Browser:** the end-to-end tests cover the sign-in and sign-up pages, the signed-out redirect, and the account page signed in as the test user, at 3 widths in both themes, with axe. They talk to the Clerk development instance, so they need the network and the Clerk keys in `.env`.
- **Voice:** the new strings pass the voice linter with 0 errors.

## What is not here yet

- Invitations exist behind the switch `solarlayout.features.invitations`, which is off, and have no endpoint yet.
- Impersonation: a token with an `act` claim gets `403` until phase 8.
- The outbox fills but nothing publishes it until phase 6.
- No projects: phase 3 adds them, as the first tenant-owned work.
