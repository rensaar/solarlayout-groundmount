# 045. Product components live in this repository, not in the library

- Status: Accepted
- Date: 19 Dec 2026
- Deciders: Arun Patra
- Supersedes: none
- Amends: [ADR 019](019-rensaar-ui-and-voice-enforced.md) (a missing component is always fixed in `rensaar-ui`), [ADR 042](042-site-map-over-esri-imagery.md) (the map component is in `@rensaar/ui`), [ADR 044](044-the-app-owns-its-words.md) (its confirmation, once the components have moved), and "Frontend, rensaar-ui, voice and visual design" in [the architecture document](../architecture/software-architecture.md#frontend-rensaar-ui-voice-and-visual-design)

## Context and problem statement

`@rensaar/ui` is the shared library of interface parts for every Rensaar product. It also holds 6 groups of components that only this product uses: the site map, the import summary, the shape list, the shape details, the site summary and the review layout. They know about plots, obstacles, repairs and revisions. They went there because ADR 019 sends every missing component to the library. This ADR answers which components belong in the library, and where this product keeps its own.

## Decision drivers

- A change to this product should not need a design version, a library release and an upgrade.
- A product rule lives in 1 place. The library's alert for an out-of-date draft contradicts [ADR 043](043-one-change-in-progress-per-project.md), so the app turns it off and draws its own.
- Every screen keeps the look of the Rensaar Web Design System.
- The boundary is checked by the build, not by memory.

## Considered options

1. A private package in this repository, `packages/ui`, for this product's components.
2. A folder of the web app, `web/components`.
3. The library, as now.

## Decision outcome

Chosen option: "a private package in this repository". Arun Patra decided on 19 Dec 2026 that application-specific components leave the library and belong to the app that owns them. A folder of the web app lost because nothing would stop a component there from reading a route, a session or the API, and then it could not be shown or tested alone. The library lost for the reasons above. A throwaway trial moved the map and the import summary and found that they look and work the same ([issue 65](https://github.com/rensaar/solarlayout-groundmount/issues/65)).

**Where a component belongs:**

| If the component                                             | It belongs in                                 |
| ------------------------------------------------------------ | --------------------------------------------- |
| Could be used, unchanged, by an unrelated product            | `@rensaar/ui`, in the `rensaar-ui` repository |
| Knows about this product, and can be shown with made-up data | `packages/ui`                                 |
| Needs a route, a session or the API                          | `web`                                         |

A library part that is missing or does not fit is still fixed in `rensaar-ui`. A lookalike of it is not built here.

**The package:**

- `packages/ui`, named `@solarlayout/ui`, is used from source and never published. It has its own Storybook.
- It builds on `@rensaar/ui` and `@rensaar/tokens`, and so does `web`. The library never depends on this product. The package passes on nothing from the library: `web` imports a library part from the library.
- 1 version of the library is installed. It is set once for the whole repository, and the package takes the version that `web` provides.
- Words are data that the app passes in, in the shape of the catalog. The package has no words of its own.

**The map:**

- The component is `SiteMap`: a geographic map of the Site. It is not called a site plan, which in engineering is a drawing of what will be built.
- It is in 2 parts. `map-base` holds the map itself: MapLibre, imagery on or off, zoom, scale, north arrow and the imagery credit. `site/site-map` holds plots, obstacles, selection and the legend, and builds on `map-base`, never the reverse. The screens for the plant's layout will need the same map behind the plant, and can build on `map-base` too.
- The Esri address and key stay in `web`, as ADR 042 says.

**How things look:** the Rensaar Web Design System stays the authority for the components that move. Their design cards and the map's colours stay there, unchanged for now.

### Consequences

Good:

- A change to a product component, its words and its rule is 1 pull request in 1 repository.
- The library holds nothing that only 1 product needs.
- The app's words are complete. Some words on the map and in the import summary are written into the library today.

Bad:

- A change to how the map looks still starts in the design system, and a new colour still needs a library release.
- The package relies on the library's styles for the map. Once the components leave, those styles look unused there. The library lists them as public, so that they are kept.
- 4 small parts that the library uses inside its own components become public: `ToolButton`, `ToolHint`, `CheckboxMark` and `RemoveButton`. Changing them later is a breaking change.
- Until the move is complete, the site pages load 2 copies of the map code. In the trial this added 10 KB to the 254 KB of the site page, compressed.
- `make verify` took 26 seconds longer in the trial, for the package's own checks.

**Not decided here:** whether MapLibre suits a plant's layout, which can have many thousands of tables. Test it at that size before the layout screens are built on it.

**Cost of reversing it:** moderate. The components can be published as a library from where they are, but each step of the move is a pull request.

### Confirmation

These checks arrive with the package, not with this ADR:

- Lint fails when the package imports Next.js, Clerk, the API client or `web`, passes on a library part, or holds a written word, a raw colour or a raw size. It fails when `map-base` imports from `site`.
- Lint fails on a style name that the theme does not have, and the typecheck fails on a map colour or size that the tokens do not have.
- The typecheck fails when the catalog lacks a word that a component needs. This replaces the test that ADR 044 names, once `SITE_WORDS` is gone.
- `make verify` runs the stories as tests, in light and dark, with axe, and checks that 1 version of the library is installed.
- A person compares screenshots before and after each component moves, and at each library upgrade.

## More information

- The plan and its order: [issue 65](https://github.com/rensaar/solarlayout-groundmount/issues/65)
- [ADR 035](035-web-design-system-and-clerk-look.md): the Rensaar Web Design System decides how a screen looks
