# Product components: standing rules

Rules for `packages/ui` (`@solarlayout/ui`), on top of the
[root `CLAUDE.md`](../../CLAUDE.md). It holds the components that know about
this product and can be shown with made-up data
([ADR 045](../../docs/adr/045-product-components-live-in-this-repository.md)).
The steps are in
[Add a product component](../../docs/how-to/add-a-product-component.md), and
the commands in
[`DEVELOPMENT.md`](../../DEVELOPMENT.md#product-components). `web` uses the
package from source: nothing is built or published.

## Boundary

- Components only. No Next.js, Clerk, API client, environment variable or
  import from `web`. Data, words and callbacks come in as props. ESLint
  enforces the imports; never silence it, move the code.
- Build from `@rensaar/ui` and its theme utilities, and pass none of the
  library on. A missing part that any product could use is a
  [library finding](../../docs/library-findings.md), never a lookalike here.
- `src/map-base/` is the map itself and names nothing about a site.
  `src/site/site-map/` builds on it, never the reverse.
- No domain rule, limit or count: the API sends it.
- Versions that `web` uses too are `catalog:`, set in `pnpm-workspace.yaml`.

## Look and words

- Before building or restyling, read the brand book and the component's card
  in `rensaar-ui/design/web-ds/`, and say its version. A look that is not
  there is a question for the design system.
- No hex, rgb, px or arbitrary Tailwind values. The map reads its colours and
  sizes from the tokens, by their typed names (`src/map-base/map-tokens.ts`).
- The package has no words of its own. A component has a type for its words in
  the catalog's shape (`SiteMapWords`), and the words go in
  `web/messages/en.json`.

## Stories and tests

- Each state has a story in `stories/`, with made-up data and the catalog's
  words (`stories/words.ts`). Never use a customer's file or name.
- A story runs as a test, with axe, when it checks a behaviour in its `play`,
  or shows a whole screen. Tag any other story `!test`: it stays in Storybook.
  4 stories also run in dark (`in-dark`): the map, Edit site, the import and
  the site's summary. Add a fifth only for colours that none of them shows. Add
  no copy of a story for another width or theme.
- Test each behaviour once, where it can be seen: a calculation in a
  `*.test.ts` file beside the code, an interaction in a story's `play`. Never
  check a class name or pin a sentence. See a new test fail before you trust
  it.
- Stress tests, also of the map, run on the local machine only, never in
  `make verify`, a deployment or any other CI
  ([Run a stress test](../../docs/how-to/run-a-stress-test.md)).
- Check 360, 768 and 1280 px in both themes, and show before and after
  screenshots in the pull request.
