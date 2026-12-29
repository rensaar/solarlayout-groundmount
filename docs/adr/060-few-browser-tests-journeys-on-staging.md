# 060. 6 browser tests on this machine, whole journeys on staging

- Status: Accepted
- Date: 29 Dec 2026
- Deciders: Arun Patra, with the DDD session
- Supersedes: none
- Amends: [051](051-browser-tests-run-without-clerk.md) (what the browser tests check, not how they run), [035](035-web-design-system-and-clerk-look.md) (the test of the look on Clerk's forms), and the End to end and Frontend rows of [Testing strategy](../architecture/software-architecture.md#testing-strategy)

## Context and problem statement

The testing strategy asks for 5 to 10 journeys, and for accessibility checks on key screens. The browser tests had grown to 51, in 91 runs. They run against stand-ins for the backend, Clerk and Esri, so they prove nothing about those 3. 1 of them stopped a deployment with a fault of its own. This ADR answers which browser tests we keep, and where the rest is checked.

## Decision drivers

- A test fails only for a reason that a user would care about.
- The checks before a deployment are short.
- A journey is tested with the real backend, the real database and the real sign-in.

## Considered options

1. 6 short browser tests on this machine, and whole journeys on staging.
2. All 51, each repaired when it fails without a reason.
3. No browser tests on this machine.

## Decision outcome

Chosen option: "6 short browser tests on this machine, and whole journeys on staging". Option 2 lost because each repair costs hours and the stand-ins grow with each test. Option 3 lost because a page that does not open at all would be found only after a deployment.

The 6 run at 1 screen size, in the light theme:

1. The home page opens, with no error in the browser.
2. A signed-out visit to an app page goes to sign-in.
3. The project page opens with its data.
4. An import goes from its review to a saved site.
5. The site page opens with its map.
6. A save that fails keeps what the person typed.

- **Accessibility** (axe) runs inside tests 3, 4 and 5.
- **Logic** in the web app is tested in Vitest, without a browser.
- **Whole journeys** are tested on staging.
- **A new browser test** needs a yes from the DDD session.

### Consequences

Good:

- The browser tests take seconds, and the stand-in for the backend only repeats the contracts' examples.

Bad:

- The phone and tablet widths and the dark theme of whole pages are not checked by `make verify`. The component tests in `packages/ui` still check parts of both.
- The library's look on Clerk's forms is not checked by a test. A person looks at the forms when Clerk is upgraded.
- A fault in a whole journey is found on staging, not before the merge.

### Confirmation

A review checks that `web/e2e/pages.spec.ts` holds these 6 tests.

## More information

- [DEVELOPMENT.md, "Browser tests"](../../DEVELOPMENT.md#browser-tests)
- [ADR 055](055-staging-before-terrain-deployed-by-a-person.md): staging, and who deploys.
