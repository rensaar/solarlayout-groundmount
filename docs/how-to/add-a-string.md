# Add a string

Every word a person reads (a label, a button, an error, an API problem's title and detail) lives in a catalog, never in code (`CLAUDE.md`, "Voice"). The voice linter checks every catalog in `make verify`.

## 1. Write it in the voice

Invoke `/rensaar-voice:rensaar-voice` before you write product text. In short: Indian English, sentence case, no contractions, numerals for counts, no "please" or "sorry", nothing the product says about itself. An error says what happened, then what to do. A button is a verb and its object: "Create project".

## 2. Put it in its catalog

| Who reads it                    | Catalog                                                                    | Used through                          |
| ------------------------------- | -------------------------------------------------------------------------- | ------------------------------------- |
| A person in the web app         | `web/messages/en.json`, grouped by screen (`projects.form.name`)           | `messages` from `web/lib/messages.ts` |
| A client of the API (a problem) | `messages/problems.properties` in `web-support`, or in a context's adapter | `ProblemFactory`                      |

In the web app, take it from the catalog; ESLint (`react/jsx-no-literals`) refuses text written in a component:

```tsx
import { messages } from "@/lib/messages";

<Field label={messages.projects.form.name}>
```

A value goes into a string through a `{placeholder}`, filled with `fill` from `web/application/projects/view.ts`: `"Use at most {limit} characters."`. Never build a sentence from pieces: word order differs between languages.

A field error that the backend reports is worded in the web app, by its code (`required`, `blank`, `too-long`, `not-positive`, `invalid`) in `projects.form.errors`: a new code needs a string there.

## 3. Lint it

```bash
pnpm lint:voice
```

0 errors is the bar. A warning names an absolute word ("each", "every", "all"): keep it only when it is literally true.

## 4. Check

```bash
make verify
```
