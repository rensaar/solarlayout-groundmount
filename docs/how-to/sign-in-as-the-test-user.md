# Sign in as the test user

The Clerk development instance has 1 shared test user. People and agents use
it to try the signed-in app locally, and the end-to-end tests sign in as it.

| What         | Value                           |
| ------------ | ------------------------------- |
| Email        | `claude+clerk_test@example.com` |
| Code         | `424242`                        |
| Name         | Claude Tester                   |
| Organisation | Claude Test Organization, admin |

The address is not a secret. It exists only in the development instance,
and production refuses it.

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
3. Enter `claude+clerk_test@example.com` and press **Continue**.
4. Enter `424242`. Clerk returns to `/account`.

The account page shows the user's `usr_` ID and the organisation's `ten_`
ID. On the first sign-in against a new database, the backend creates the
`user_account`, `tenant` and `membership` rows then, with 3 rows each in
`audit_log` and `outbox`.

The user belongs to 1 organisation, so Clerk makes it active and skips the
"choose organisation" step. A user with 2 or more organisations, or none,
gets that step after the code.

## In the end-to-end tests

`web/e2e/test-user.ts` signs a test page in through a Clerk sign-in token,
with no form and no code. That needs `CLERK_SECRET_KEY` in `.env`. The
signed-in pages then read the mock API, so they show the contract's example
IDs, not this user's.

## If the user is missing

Someone with access to the Clerk dashboard re-creates it in the development
instance, under **Users**, with the email above and the name Claude Tester.
They then add it, as admin, to an organisation named Claude Test
Organization. Do not create it from code: account changes in Clerk go
through a person (root `CLAUDE.md`, "Git").
