# POC scope: a UI package and Storybook in this repository

- Status: Draft, for Arun Patra to approve
- Date: 19 Dec 2026
- Issue: [#65](https://github.com/rensaar/solarlayout-groundmount/issues/65)
- Branch: `poc/ui-package`, which is never merged

## Why

The site's map and review panels live in `@rensaar/ui`, although only this app uses them. Issue #65 moves them here. The proposal is a private package, `packages/ui`, that the web app uses directly from source, with its own Storybook. This POC finds out whether that works before any production code moves.

It is throwaway. What lasts is the answers: they go into issue #65 and an ADR. The real work then starts from `main`, with none of this code.

## Questions to answer

The first 2 can stop the plan, so they come first.

| #   | Question                                                              | Why it is uncertain                                                                                                                                                                                                                                            | Passes when                                                                                                                                                                      |
| --- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | Does the map run from source in Next.js and in Storybook?             | MapLibre needs a separate worker file. The library prepares it in a build step, and a package used from source has none.                                                                                                                                       | The map draws shapes, with no console error, in `next dev`, in `next build` with `next start`, in Storybook and in its static build.                                             |
| Q2  | Can the map live outside the library without a change to the library? | The map tells the library's toolbar, zoom buttons and legend when space is tight, through a context the library does not export (`CompactContext`). It also uses `useCanvasSize`, `ToolButton`, `ToolHint` and `useMergedRefs`, which are not exported either. | At 360 px the map looks and behaves as it does today. Each helper has an answer: not needed, written here, or exported by the library.                                           |
| Q3  | Can moved and unmoved components work together?                       | The move takes several pull requests, so a map from here must work with panels that are still in the library.                                                                                                                                                  | The site page runs with the map from `packages/ui` and the other panels from `@rensaar/ui`.                                                                                      |
| Q4  | Can the components take every word from the app?                      | They fall back to `SITE_WORDS` today. The package may not import from `web`, and stories need words too.                                                                                                                                                       | The moved components have no built-in words, a missing word is a type error, and stories show the app's catalog.                                                                 |
| Q5  | Do the stories work as tests here?                                    | The app's unit tests have no browser. The library runs its stories in Chromium, with axe, in both themes.                                                                                                                                                      | The copied stories pass in light and dark, and 1 planted fault makes 1 of them fail.                                                                                             |
| Q6  | Can lint hold the boundary?                                           | Without it, the package will slowly depend on Next.js, the API or the app.                                                                                                                                                                                     | An import of Next.js, Clerk, `@solarlayout/api-client` or `web` fails lint, and so does a raw colour or size.                                                                    |
| Q7  | What does it cost each day?                                           | It adds Vite beside Next.js, and `make verify` runs on every push.                                                                                                                                                                                             | We have numbers: the time `make verify` takes before and after, the site page's JavaScript size before and after, and whether an edit shows at once in the app and in Storybook. |

## What we build

Only enough to answer the questions, as copies. The library keeps its own.

- **`packages/ui`**, named `@solarlayout/ui`, private and used from source as `packages/api-client` is. 1 folder, `site`.
- **The map** (`SiteMap`), the hardest component, with the files it needs.
- **1 panel** (`ImportSummary`), an ordinary component. The rest are like it.
- **Storybook** in `packages/ui`, with the stories of those 2 components and their tests.
- **The site page and the import review** in `web`, using the copies.

## What we leave out

- Any edit to `rensaar-ui`, its design system or its releases. If the library must change, we write down the exact change and work around it here.
- The other 4 components: `ReviewLayout`, `ShapeList`, `ShapeDetails` and `SiteSummary`.
- Any change to how a screen looks, what it says or what it does.
- Any change to the backend, the contracts or the domain model.
- Publishing Storybook, Turborepo and image comparison tests.
- Polish: no ADR, no how-to guide and no complete set of tests on this branch.

## Order, and when to stop

1. **Measure today:** `make verify` and the size of the site page, on `main`.
2. **The map in Next.js and Storybook** (Q1), then at 360 px (Q2).
3. **The map on the real site page** beside the library's panels (Q3).
4. **The panel,** with words from the catalog (Q4).
5. **Story tests, lint and the second measurement** (Q5 to Q7).

**Stop after step 2 and report** if the map cannot run from source without a fragile workaround, or cannot work at 360 px without a library change. We then choose between a build step for the package, a small library release first, and leaving the map in the library for now.

## What you get

- **A go, a go with changes, or a no,** with the answer and the evidence for each question.
- **Something to open:** the app on port 3100 and Storybook on port 6007, with the commands to start them.
- **The list of library helpers,** with what to do about each.
- **A plan for the real move:** its pull requests in order, what each needs, and what goes into the ADR.

The answers are added to this document and copied to issue #65. The branch is then deleted once you agree.

## Rules on this branch

- The branch stays on this machine, with local commits only. It is not pushed, has no pull request and never reaches `main`.
- The standing rules on secrets, the user's own servers and test data still hold. Storybook uses made-up shapes and no imagery key.
- A check may fail here if the report says so. No check is loosened.

## To decide before we start

1. **Scope:** the map and 1 panel. This is the suggestion, as the map holds the risk and 1 panel shows the ordinary case.
2. **What "acceptable" means for Q7:** suggestion, at most 2 minutes more on `make verify`. Over that, story tests run as their own command, and we decide when.

## Result: go, with changes

19 Dec 2026. The map and the import summary run from `packages/ui` in the app and in Storybook, and they look the same as today. 2 changes to the plan come out of it: a small library release goes first, and the words move in the catalog's own shape.

| #   | Answer                | Evidence                                                                                                                                                                                                                                                                                               |
| --- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Q1  | Yes                   | The map draws in `next dev`, in `next build` with `next start`, in Storybook and in its static build. The worker needs 1 line and no build step. No console errors, except 1 story error on Storybook's first cold start that did not return in the next run.                                          |
| Q2  | Yes                   | 36 pictures of the site page and the import review, at 360, 768 and 1280 px in both themes, compared with the library's map: 28 are identical and 8 have differences too faint to see. `CompactContext` is not needed, because the library's parts take a `compact` property.                          |
| Q3  | Yes                   | Both pages run with the moved components beside the library's panels. All 49 page tests that were run pass.                                                                                                                                                                                            |
| Q4  | Yes, with 1 exception | Each component names the part of the catalog it needs and the app passes `messages.site`. A word taken out of the catalog fails the typecheck, in the app and in the stories. The exception is the library's compass, which has "North is up" and "Turn north up" written into it.                     |
| Q5  | Yes                   | 30 story tests pass, with axe. The ordinary stories run in both themes; the map's run in light and 1 of them in dark, as in the library. A broken alert and a button without a name were both caught.                                                                                                  |
| Q6  | Yes                   | Imports of Next.js, Clerk, the API client and `web` fail lint. So do raw colours, raw sizes and text written into a component.                                                                                                                                                                         |
| Q7  | Within the limit      | `make verify` takes 133 s, from 107 s (1 run each). The package's own steps take 31 s of it. An edit shows in the app in 0.2 s or less, and in Storybook in 0.2 to 1.6 s, without a reload. The site page's JavaScript is 264 KB compressed, from 254 KB, and the import review's 288 KB, from 274 KB. |

The pages are larger because the library's map is still in the build beside the copy. It should go when the library drops its map; that is not measured.

### What else it showed

- **The app shows words today that are not in its catalog.** The map's menus, zoom buttons, legend and announcements, and the summary's counts, have English written into the library's code. ADR 044 says the app owns its words, so the move also closes that gap.
- **The Esri credit is not our wording.** It is the supplier's text, so it now sits with the imagery settings and not in the catalog.

### Library helpers

| Helper                         | Needed by                                          | What to do                                |
| ------------------------------ | -------------------------------------------------- | ----------------------------------------- |
| `CompactContext`               | Map                                                | Not needed                                |
| `MapScaleControls`             | Map                                                | Moves here with the map                   |
| `useCanvasSize`                | Map                                                | Write it here (about 30 lines)            |
| `ToolButton`, `ToolHint`       | Map                                                | The library exports them                  |
| `useMergedRefs`                | Map, `ReviewLayout`, `ShapeDetails`, `SiteSummary` | The library exports it                    |
| `CheckboxMark`, `RemoveButton` | `ShapeList`                                        | The library exports them                  |
| `NorthArrow`                   | Map                                                | The library takes its words as a property |

The POC used its own copies of the first 2 exports. The real move should not, because our rule is no lookalikes of library parts.

### What is agreed

Agreed by Arun Patra, 19 Dec 2026, after the POC:

- **A private package, `packages/ui`,** used from source and never published, with its own Storybook. It depends on the published `@rensaar/ui` and `@rensaar/tokens`, never the reverse.
- **The name is `SiteMap`,** not "Map". It is a geographic map of the Site, the term in our domain and in ADR 042. "Site plan" is not used: in engineering it means a drawing of what will be built. The stories become "Site map" and "Site map states", and the types `SiteMapWords`, `SiteMapLayers` and `SiteMapPick`.
- **The map is split in 2.** The later layout screens will also show a map behind the PV plant, which the user can switch on or off.

| Folder          | Holds                                                                        |
| --------------- | ---------------------------------------------------------------------------- |
| `map-base`      | MapLibre set-up, imagery on or off, zoom, scale, north arrow, imagery credit |
| `site/site-map` | Plots, obstacles, selection, legend and the rest that is about a site        |

- `site/site-map` uses `map-base`, never the reverse. `map-base` names nothing about a site.
- MapLibre is a dependency of `packages/ui` only. It leaves `@rensaar/ui` with the old map. The Esri address and key stay in `web`.
- Nothing is built for layouts now.

### Plan for the real move

1. **Here: the ADR and the rules.** The ADR amends ADR 042 and says what belongs in the library and what belongs to an app. The rules that send product components to the library change with it: `CLAUDE.md`, `web/CLAUDE.md`, `docs/library-findings.md` and How we build (stage 8).
2. **`rensaar-ui`: a minor release.** It exports `ToolButton`, `ToolHint`, `useMergedRefs`, `CheckboxMark` and `RemoveButton`, and the compass takes its words from the app. The rule against app components goes into its `CLAUDE.md`, `CONTRIBUTING.md` and architecture.
3. **Here: `packages/ui`** with Storybook, lint and story tests, and the map, split into `map-base` and `site/site-map`.
4. **Here: `ImportSummary`, `ConfirmImportDialog` and `ReviewLayout`.**
5. **Here: `ShapeList` and `ShapeDetails`,** with its problem panels.
6. **Here: `SiteSummary` and `SiteRevisions`,** and the end of `siteLabels` and its test. A new ADR updates ADR 044's confirmation.
7. **`rensaar-ui`: a major release** that removes the 6 components and `SITE_WORDS`.
8. **Here: take that release,** and measure the page size again.

Each step is 1 pull request and leaves `main` working. Steps 2 and 7 each end with a release, which Arun makes.

**The ADR records:** the test for what belongs in the library; a private package used from source; words as data in the catalog's shape; the lint boundary, including `map-base`; story tests in `make verify`; and where the design cards stay.

### Still open

- **The design cards:** do the cards for these components, and the map's colours, stay in the Rensaar Web Design System? Suggestion: yes, unchanged for now. For Arun, before the ADR is accepted.
- **MapLibre at the size of a plant:** a large plant can have many thousands of tables, and the map is not tested at that size. Test it when layout work starts, before choosing MapLibre for that screen.

### See it

The app is on port 3100 and Storybook on port 6007, from the branch `poc/ui-package`:

```bash
make dev-agent
```

```bash
pnpm --filter @solarlayout/ui storybook
```
