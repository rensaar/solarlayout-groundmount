# Sign in as a test user

The Clerk development instance has 2 shared test users. People and agents use
them to try the signed-in app locally. The tenant user is the one to use for
tenant screens, and the end-to-end tests sign in as it. The staff user is for
the staff admin screens and the `/v1/admin/**` API (ADR 013).

| What            | Tenant user                     | Staff user                                |
| --------------- | ------------------------------- | ----------------------------------------- |
| Email           | `claude+clerk_test@example.com` | `claude-staff+clerk_test@solarlayout.app` |
| Code            | `424242`                        | `424242`                                  |
| Name            | Claude Tester                   | Claude Staff                              |
| Organisation    | Claude Test Organization, admin | Claude Staff SolarLayout, admin           |
| Public metadata | none                            | `{"platformRole": "staff_admin"}`         |

The addresses are not secrets. They exist only in the development instance,
and production refuses them.

## Why this address works

The instance signs people in with an email code, not a password: sign-up
with a password is off, to stop abuse. An address with `+clerk_test` in it
is a Clerk test address. On a development instance, Clerk sends no email to
it and accepts `424242` as its code. See Clerk's guide to
[test emails and phones](https://clerk.com/docs/guides/development/testing/test-emails-and-phones).

## Sign in by hand

1. Start the stack: `make dev`, or `make dev-agent` for Claude Code
   ([Local profiles](../../DEVELOPMENT.md#local-profiles)).
2. Open `/account`: <http://localhost:3000/account>, or
   <http://localhost:3100/account> on the agent profile. The proxy sends a
   signed-out visit to `/sign-in`.
3. Enter `claude+clerk_test@example.com`, or the staff user's address, and
   press **Continue**.
4. Enter `424242`. Clerk returns to `/account`.

The account page shows the user's `usr_` ID and the organisation's `ten_`
ID. On the first sign-in against a new database, the backend creates the
`user_account`, `tenant` and `membership` rows then, with 3 rows each in
`audit_log` and `outbox`.

The user belongs to 1 organisation, so Clerk makes it active and skips the
"choose organisation" step. A user with 2 or more organisations, or none,
gets that step after the code.

## The staff user

The staff user is staff because its public metadata holds
`platformRole: staff_admin`. The session token copies that value into its
`platformRole` claim (ADR 027), and the backend reads it from the
token. The organisation plays no part in staff rights: it exists because
no user signs in without one, and the user acts in it as a tenant admin.

Its address is on the company domain, `solarlayout.app`, because staff
accounts are limited to that domain (ADR 013). To switch users, sign out
first; to be signed in as both at once, use a private window for 1 of them.

## In the end-to-end tests

`web/e2e/test-user.ts` signs a test page in through a Clerk sign-in token,
with no form and no code. That needs `CLERK_SECRET_KEY` in `.env`. The
signed-in pages then read the mock API, so they show the contract's example
IDs, not this user's.

## If a user is missing

Someone with access to the Clerk dashboard re-creates it in the development
instance, under **Users**, with the email and name in the table above, then
adds it, as admin, to an organisation with the name in the table. For the
staff user, they also set its public metadata to
`{"platformRole": "staff_admin"}`. Do not create either from code: account
changes in Clerk go through a person (root `CLAUDE.md`, "Git").
