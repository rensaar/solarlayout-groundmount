# 051. Browser tests run without Clerk

- Status: Accepted
- Date: 22 Dec 2026
- Deciders: Arun Patra (that browser tests do not use the real Clerk); the DDD session (the setup)
- Supersedes: none
- Amends: the Frontend row of [Testing strategy](../architecture/software-architecture.md#testing-strategy)
- Amended by: [ADR 060](060-few-browser-tests-journeys-on-staging.md), for which browser tests there are

## Context and problem statement

The browser tests signed in through the Clerk development instance. They needed a secret key and a connection, and 1 of them failed now and then. With a development key, Clerk's browser script deletes 2 of its cookies and writes them again, on each page load and later. A request sent in that gap counts as signed out. This ADR answers what the browser tests use in place of Clerk.

## Decision drivers

- A test fails only for a reason that a user would care about.
- `make verify` works with no secret and no connection to Clerk.
- The app's own code has no switch for tests.
- The tests still run Clerk's own code, because a session that expires or a changed cookie is a real fault.

## Considered options

1. Clerk's own code, with a stand-in that answers for its service.
2. The real development instance, with tests that wait until Clerk has loaded.
3. A fake sign-in inside the app, on for tests only.

## Decision outcome

Chosen option: "Clerk's own code, with a stand-in", because nothing in the app changes and nothing leaves the machine. Waiting lost because Clerk rewrites the cookies later too, so the failure becomes rarer and does not end. A fake sign-in lost because a switch that turns sign-in off can reach production.

1. **Keys.** The test build has stand-in keys of the production type. With those, Clerk's script does not use the 2 cookies in that way. The host in the key does not exist.
2. **Sign-in.** A test signs in by setting 2 cookies: a session token, and the time of the sign-in. The mock API makes a key pair for each run, signs the token and serves the public key. Clerk's server code checks the token as it does in production.
3. **Clerk's service.** Playwright answers it: Clerk's files come from `node_modules`, and its settings and the signed-in person are small JSON answers in `web/e2e/`.
4. **Nothing else.** A page that asks for anything outside the machine fails its test. Esri's tiles are drawn by the tests ([ADR 042](042-site-map-over-esri-imagery.md)).
5. **A build of its own.** The keys are built into the app, so the tests build into `web/.next-e2e`. `make dev` and `make dev-agent` never read that folder.

### Consequences

Good:

- The tests need no secret, no test user and no connection to Clerk or Esri.
- The look on Clerk's forms is still checked in `make verify`.

Bad:

- A change in Clerk's service does not fail a test. A person signs in by hand when Clerk's packages are upgraded.
- The JSON answers follow Clerk's format, which can change with an upgrade. The tests then fail, and the answers are corrected.
- `@clerk/clerk-js` is a development dependency. The app itself does not use it: in production the browser gets that file from Clerk.

### Confirmation

`web/e2e/test.ts` fails a test whose page asks for anything outside the machine. `make verify` passes without Clerk's keys.

## More information

- [DEVELOPMENT.md, "Browser tests"](../../DEVELOPMENT.md#browser-tests) says how to upgrade Clerk with this setup.
- [ADR 008](008-clerk-as-identity-provider.md): Clerk is the identity provider.
- [ADR 035](035-web-design-system-and-clerk-look.md): the library's look on Clerk's forms, which 1 of these tests checks.
