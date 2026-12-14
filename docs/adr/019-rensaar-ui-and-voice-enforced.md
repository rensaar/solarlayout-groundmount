# 019. @rensaar/ui as the only UI source, and Rensaar Voice V1 enforced by make verify

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers

## Context and problem statement

Every product surface must follow Rensaar Voice V1 and the Rensaar Design System V1. Product text includes UI text, API error messages, emails, reports, PDFs and any in-app assistant. We need to decide how the web app and the backend are held to the design system and the voice.

## Decision drivers

- The app must comply with the design system from day one.
- A major release of `rensaar-ui` should restyle every Rensaar app at once.
- Business rules live in the backend only, so the frontend must not duplicate them.
- Rules that are not checked drift, so the build must check them.

## Considered options

1. `@rensaar/ui` and `@rensaar/tokens` as the only UI source, and Rensaar Voice V1 on each product surface, both enforced by `make verify`.
2. Guidelines without enforcement.

## Decision outcome

Chosen option: "`@rensaar/ui` as the only UI source, with voice enforced". The library is the only route by which the design system reaches the product. Guidelines without enforcement would depend on memory and goodwill, which the architecture rules out.

- Screens use only `@rensaar/ui` components and theme utilities. Icons come through the library's Lucide wrapper.
- A missing component is recorded as a library finding and fixed in `rensaar-ui`, not rebuilt as a lookalike.
- Each product string lives in a message catalog, in Next.js and in Kotlin.
- 1 formatting module per stack formats amounts, units, dates and percentages.
- `@rensaar/ui` and `@rensaar/tokens` are pinned, and upgrades arrive by reviewed pull request.

### Consequences

Good:

- The build, not a reviewer, catches off-brand colours, fonts and literal text, in light and dark themes.
- Voice errors in catalogs fail the build before they reach a user.

Bad:

- A gap in the library is fixed in `rensaar-ui` and released before the app can use the fix.
- `@rensaar/*` packages come only from GitHub Packages, so each engineer needs a token in `~/.npmrc`.

### Confirmation

ESLint bans other UI kits, hex, rgb and px values, arbitrary Tailwind values, ad-hoc font families, inline style colours and literal JSX text. `voice_lint.py` runs on each catalog in `make verify` and fails the build on any error.

## More information

- [Frontend, rensaar-ui, voice and visual design](../architecture/software-architecture.md#frontend-rensaar-ui-voice-and-visual-design)
- [Guardrails and CI](../architecture/software-architecture.md#guardrails-and-ci)
