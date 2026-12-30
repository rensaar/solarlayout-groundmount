# Web app: standing rules

Rules for the Next.js app in `web/`, on top of the
[root `CLAUDE.md`](../CLAUDE.md). Commands, versions and troubleshooting are in
[`DEVELOPMENT.md`](../DEVELOPMENT.md). The app copies the reference app
(`rensaar-ui-ref-impl-app`): read its `README.md`, `CLAUDE.md` and
`docs/ARCHITECTURE.md` before adding a pattern. `AGENTS.md` holds Next.js's
own notes for agents; read the docs in `node_modules/next/dist/docs/` before
you use a Next.js API.

## Design system and voice

- Before building or restyling a screen, read the brand book and the
  component's card in `rensaar-ui/design/web-ds/`, the pinned copy of the
  Rensaar Web Design System, and say its version. Build only from
  `@rensaar/ui`, `@solarlayout/ui` and the theme utilities in
  `@rensaar/ui/theme.css`. The
  `rensaar-design-system` plugin is for print: do not use it here.
- No hex, rgb, px or arbitrary Tailwind values in square brackets, no new
  colours, no emoji. Clerk's look is the library's `clerkAppearance`: style
  nothing of Clerk's here. A missing part that any product could use is a
  library finding, fixed in `rensaar-ui`, never a lookalike here. A component
  that knows about this product never goes to the library
  ([ADR 045](../docs/adr/045-product-components-live-in-this-repository.md)):
  if it can be shown with made-up data it goes in `packages/ui`
  ([Add a product component](../docs/how-to/add-a-product-component.md)), and
  if it needs a route, a session or the API it stays here.
  Record a finding in
  [`docs/library-findings.md`](../docs/library-findings.md).
- Write each string for the person who reads it on that screen, in that
  state (often a new user): [Add a string](../docs/how-to/add-a-string.md),
  step 1. An empty state says what the thing is and leaves the action to its
  1 button.
- Before writing any product text, invoke `/rensaar-voice:rensaar-voice`.
  Every string a person reads lives in `messages/en.json` and reaches a
  component through `lib/messages.ts`, never as a literal. Library components
  with built-in words (`ThemeSwitch`, `SkipLink`) get them from the catalog
  too.
- A component of `@solarlayout/ui` takes its words as data:
  `words={messages.site}`. The typecheck fails when the catalog lacks one.
- The app owns its words
  ([ADR 044](../docs/adr/044-the-app-owns-its-words.md)): to change a
  sentence, change the catalog. It needs no design change or library release.
- Before a pull request, run `/rensaar-voice:check` and compare each changed
  screen with the design system's cards in both themes.

## Layers

- Dependencies point inward: from `app` and `components` to `server`, to
  `application`, to `domain`; `infrastructure` implements ports. ESLint
  enforces this; never silence the rule, move the code.
- View code names things with the domain's terms, from the context's
  `glossary.md` in [`docs/domain/`](../docs/domain/README.md). The words a
  person reads still come from the message catalog.
- Business rules live in the backend only. `application/` holds view logic,
  `infrastructure/` is the API client generated from `contracts/`, and no
  domain rule is repeated in TypeScript. If a screen needs a reason, a
  limit, a count or a yes/no that the API does not send, that is a gap in
  the contract. Stop, and ask for the field. Signs you are about to break
  this:
  - a domain number in TypeScript or the catalog (10 m, 100 m, 25 MB);
  - a branch on a shape's kind or mark that decides what is allowed.
- The backend is reached only through the generated client
  (`@solarlayout/api-client`), from `infrastructure/`, wired in `server/`. The session token
  comes from `getToken()` per request and is never cached.
- The session token lasts about a minute, and a Server Action with an ended
  one is lost. A component sends each action through `lib/send.ts`: import it
  from the folder's `actions.ts` (`components/site/actions.ts`), or wrap one
  from the `actions` prop in `sent()`, or in `read()` when it only reads.
  ESLint enforces this. An action that could not be sent, or failed on its way,
  answers `undefined`, and the person was told: leave the page as it is. It
  may have been carried out, so a retry repeats the same request: the same
  version, or the same Idempotency-Key with the same body.

## Routes and screens

- Every route gets `loading.tsx` and `error.tsx`, and `not-found.tsx` if it
  takes an ID. Request-time reads go inside `<Suspense>`.
- Public pages sit in `app/(marketing)`, under the full `SiteNav` and
  `SiteFooter`: the landing page, every marketing page and `/build`. While
  the product is in development the marketing pages are concept pages, and
  their logos, figures and prices are samples. Sign-in and sign-up sit in
  `app/(auth)`, inside the `AuthShell`. The signed-in app and staff
  admin get their own route groups with the App shell. No screen shows 2 of
  these frames.
- In the App shell, the bar holds the breadcrumb and the account menu; the
  page's title, description and actions are in the body (`Page` in
  `components/page.tsx`).
- 1 `h1` per page. Check 360, 768 and 1280 px in both themes: no sideways
  scroll, 44 px touch targets, a designed phone layout.

## Tests

- Vitest for logic in view code, hooks and formatters (`*.test.ts`).
- Playwright for the 6 browser tests in `e2e/pages.spec.ts`, and no more: a new
  one needs a yes from the DDD session
  ([ADR 060](../docs/adr/060-few-browser-tests-journeys-on-staging.md)). Test
  logic in Vitest, and a whole journey on staging. Pages read the API served by
  `e2e/mock-api.ts`, which answers with the contracts' examples: to change the
  data a test sees, change the contract's example. Import `test` from
  `e2e/test.ts`: it stands in for Clerk and Esri, waits until React runs a page
  that a test opens, and fails a page that asks for anything outside the machine
  ([ADR 051](../docs/adr/051-browser-tests-run-without-clerk.md)).
- A test must fail for a reason a user would care about, and fail only
  then. No tests of how third-party UI behaves (Clerk's forms), of markup a
  component library already tests, or of a 1-line condition. A flaky test is fixed or
  deleted, never retried (architecture, "Testing strategy").
- Stress tests, also of the map, run on the local machine only, never in
  `make verify`, a deployment or any other CI
  ([Run a stress test](../docs/how-to/run-a-stress-test.md)).
- Never weaken a check: no disabled lint rule, test or axe rule.
