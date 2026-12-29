# Add a product component

A product component knows about this product: plots, obstacles, the plant's layout. It lives in `packages/ui`, never in the library ([ADR 045](../adr/045-product-components-live-in-this-repository.md)).

## 1. Decide where it belongs

| If the component                                             | It belongs in                                                                                |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Could be used, unchanged, by an unrelated product            | `@rensaar/ui`: record a [library finding](../library-findings.md) and fix it in `rensaar-ui` |
| Knows about this product, and can be shown with made-up data | `packages/ui`                                                                                |
| Needs a route, a session or the API                          | `web`                                                                                        |

## 2. Read how it should look

Read the brand book and the component's card in `rensaar-ui/design/web-ds/`, and say the version. A look that is not there is a question for the design system, not a decision made here.

## 3. Build it

Give it a folder under its context, such as `packages/ui/src/site/site-map/`, with an `index.ts` for what it shares, and add that folder to `exports` in `packages/ui/package.json`.

- Build it from `@rensaar/ui` and the theme's utilities. `web` imports a library part from the library, so the package passes none on.
- Take the data, the words and the callbacks as props. It reads no route, session, API or environment variable.
- Give its words a type in the catalog's shape, such as `SiteMapWords`. It has no words of its own. [Add the words](add-a-string.md) to `web/messages/en.json` and pass that part of the catalog: `words={messages.site}`.
- Name things with the context's glossary (`docs/domain/<context>/glossary.md`).
- A rule of the domain stays in the backend. If the component needs a limit or a yes or no, the API sends it.
- A map that is not about a site builds on `packages/ui/src/map-base/`, which names nothing about a site.

## 4. Show it and test it

Write a story for each state in `packages/ui/stories/`, with made-up data and the words from the catalog (`stories/words.ts`).

- A story runs as a test, with axe, when its `play` function checks a behaviour that can break, or when it shows a whole screen. Tag any other story `!test`: it stays in Storybook.
- `in-dark` runs a story in the dark theme too. 4 stories have it, and together they show most colours. Add it only for colours that none of them shows.
- Test a calculation in a `*.test.ts` file beside the code.
- Find text by its catalog key, never by its sentence. See each test fail once.

```bash
make storybook
```

Look at it at 360, 768 and 1280 px in both themes, from Storybook's toolbar.

## 5. Check

While you work, the package's own checks are faster than the whole gate:

```bash
pnpm --filter @solarlayout/ui lint
```

```bash
pnpm --filter @solarlayout/ui typecheck
```

```bash
pnpm --filter @solarlayout/ui test
```

Then everything:

```bash
make verify
```

In the pull request, show screenshots: the new component, or before and after for a change.
