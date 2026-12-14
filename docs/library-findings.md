# Library findings

Gaps found in `@rensaar/ui` and the reference app while building this platform. A finding is fixed in its own repository, never with a lookalike here (`CLAUDE.md`, "Missing component"). A workaround in this repository carries a `TODO(<repo>#<issue>)` comment. When a release fixes a finding, upgrade, remove the workaround and its TODO, and mark the finding closed.

| #   | Repository              | Issue                                                               | Finding                                                                                         | Workaround here                                                         | Status |
| --- | ----------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------ |
| 1   | rensaar-ui-ref-impl-app | [#10](https://github.com/rensaar/rensaar-ui-ref-impl-app/issues/10) | ESLint does not enforce the no-raw-values and no-literal-text rules that its `CLAUDE.md` states | None: `web/eslint.config.mjs` has both rules                            | Open   |
| 2   | rensaar-ui              | [#30](https://github.com/rensaar/rensaar-ui/issues/30)              | No `DescriptionList` component for key–value pairs                                              | `web/app/(public)/build/page.tsx` uses a 2-row `Table` with row headers | Open   |
