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
