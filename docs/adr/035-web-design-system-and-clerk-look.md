# 035. The Rensaar Web Design System is the visual authority, and Clerk's look comes from the library

- Status: Accepted
- Date: 15 Dec 2026
- Deciders: the 2 platform engineers
- Supersedes: none
- Amends: ADR 019 (Design System V1 as the visual authority, and the app's own rule for raw values), ADR 027 (the line on square corners, no shadows and no animations), and "Frontend, rensaar-ui, voice and visual design" in the architecture document
- Amended by: [ADR 060](060-few-browser-tests-journeys-on-staging.md), for how the look on Clerk's forms is checked

## Context and problem statement

ADR 019 names the Rensaar Design System V1 as the visual authority. That system now covers print: decks, documents and letterheads. Web apps have their own, the Rensaar Web Design System, and `@rensaar/ui` 2.0.0 implements it with new colours, fonts, corners and shadows. The app also kept its own look for Clerk's forms, and its own lint rule for raw values. The question: what decides how a screen looks, and who keeps the look of Clerk's forms?

## Decision drivers

- 1 source decides how a screen looks, for people and for AI tools.
- A library release restyles every screen, Clerk's included.
- A Clerk upgrade that renames an element must not remove its style unnoticed.

## Considered options

1. The Rensaar Web Design System through `@rensaar/ui` 2, with Clerk's look and the raw-value rule from the library.
2. The same design system, with Clerk's look and the raw-value rule kept in this repository.

## Decision outcome

Chosen option: "the Web Design System, with Clerk's look and the rule from the library". Option 2 repeats in each Rensaar app what the library now publishes, and each copy drifts.

- **Visual authority:** the Rensaar Web Design System, an artifact. `rensaar-ui` holds the pinned copy that each release is built from: the brand book, the tokens and a card per component, in `design/web-ds/`. The `rensaar-design-system` plugin is for print and does not apply to the web app.
- **Clerk's look:** `clerkAppearance` from `@rensaar/ui/clerk`. Nothing about Clerk is styled in this repository. `animations: false` stays on top of it: without it, axe can read text in the middle of a fade. Sign-in and sign-up sit inside the library's `AuthShell`. The catalog's words, the bundled `@clerk/ui` and the order of the CSS layers stay as ADR 027 set them.
- **Raw values:** the rule `rensaar/no-literals`, through the `app()` preset of `@rensaar/eslint-config`, replaces the app's own patterns. It reports what they did, and also `rem`, `ms`, steps off the spacing grid, raw colour ramps and raw numbers in style objects. It allows a bracketed selector in a variant, such as `data-[state=open]:`, which is not a value. It misses the `hwb()` colour function, so 1 small rule here bans that until the library does. The rules for literal text and for layers stay.

### Consequences

Good:

- A design change reaches each screen, and Clerk's forms, through 1 dependency upgrade.
- Off-grid spacing and raw ramps, which passed before, now fail the build.

Bad:

- A flaw in Clerk's look waits for a library release. The account window has text below the contrast minimum today ([library findings](../library-findings.md)).
- The look depends on Clerk's element names, which are Clerk's to change. The test below reports a renamed one.

### Confirmation

- `make verify` runs the lint rules. The change that introduced the preset planted 16 raw values; each one was reported.
- `web/e2e/clerk-look.spec.ts` checks, in both themes, that each element `clerkAppearance` styles on the email, code and sign-up steps is on the page with its token's value. It tests the library's look, not Clerk's behaviour. Its type check fails when the library styles an element that the test does not cover.

## More information

- [Frontend, rensaar-ui, voice and visual design](../architecture/software-architecture.md#frontend-rensaar-ui-voice-and-visual-design)
- [ADR 019](019-rensaar-ui-and-voice-enforced.md), [ADR 027](027-clerk-sign-up-and-session-tokens.md)
