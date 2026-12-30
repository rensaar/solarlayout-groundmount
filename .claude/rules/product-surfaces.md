---
paths:
  - "web/**"
  - "packages/ui/**"
  - "contracts/**"
  - "backend/**/messages/**"
  - "backend/**/*Problem*.kt"
---

# Product surfaces

- **The landing page is a mock.** The public landing page is a placeholder
  mock. It is never a source of requirements. Requirements come only from
  `docs/domain/`, the ADRs, the architecture and GitHub issues.
- **Write for the reader's moment.** Before any product text, name who reads
  it and in what state, often a new user who has arrived, and write what
  helps them most then: what the thing is, 1 action, a version per role where
  the next step differs, nothing the product does not do yet, in a neutral,
  ordinary tone
  ([Add a string](../../docs/how-to/add-a-string.md), step 1).
- **Voice.** Before writing any product text (UI, API error messages,
  emails, reports), invoke `/rensaar-voice:rensaar-voice`. Every product
  string lives in a message catalog, never inline. The voice linter must
  report 0 errors. Change or add a sentence here, in the catalog, and have it
  reviewed in the pull request: never ask Claude Design or `rensaar-ui` for
  words, only for how something looks or behaves.
- **Visual design.** Before building or restyling a screen, read the Rensaar
  Web Design System: the brand book and the component's card in the pinned
  copy, `rensaar-ui/design/web-ds/`, and say its version
  ([ADR 035](../../docs/adr/035-web-design-system-and-clerk-look.md)). Build only
  from `packages/ui`, `@rensaar/ui` and the theme utilities in
  `@rensaar/ui/theme.css`. No hex, rgb, px or arbitrary Tailwind values
  (`-[...]`), no new colours, no emoji. The `rensaar-design-system` plugin is
  for print: do not use it here.
- **Missing component.** First decide where it belongs
  ([ADR 045](../../docs/adr/045-product-components-live-in-this-repository.md)).
  A part that an unrelated product could use unchanged is a library finding:
  record it and fix it in `rensaar-ui`, never with a lookalike here. A
  component that knows about this product belongs in `packages/ui`, built from
  `@rensaar/ui`: follow
  [Add a product component](../../docs/how-to/add-a-product-component.md) and
  [`packages/ui/CLAUDE.md`](../../packages/ui/CLAUDE.md). Never add one to the
  library.
- **The reference app** (`rensaar-ui-ref-impl-app`) is the template for the
  web app's setup, routes, layers and tests. Business rules live in the
  backend only.
