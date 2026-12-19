# Add a string

The words a person reads (a label, a button, an error, an API problem's title and detail) live in a catalog, not in code (`CLAUDE.md`, "Voice"). The voice linter checks every catalog in `make verify`.

## 1. Write for the reader's moment

Before the words, name who reads them and when. Most screens are read by someone who has arrived: a new user, or one on a part of the product they have not used. Write what helps that person most at that moment, not a general instruction.

1. **Name the reader and the moment.** Who are they, what do they know, what state is the screen in, what can their role do? "A new user, first visit, their organisation has no projects, and their role can create one."
2. **Say what the thing is.** A cold reader needs to know what a project, a revision or a layout is before they act on it. Let the control carry the action: the button already says "New project", so the text does not repeat it.
3. **Write 1 version per role when the next step differs.** Platform staff add items to the global catalog; a person in an organisation cannot, so their empty state says who does.
4. **Describe only what the product does today.** A project will hold a site and layouts, but until those screens exist, the text does not promise them. The words grow with the product.
5. **Use a numeral for a count, not for an article.** "3 projects", but "a project holds the design work for a solar plant": "a" there names a kind of thing, not a number.
6. **Keep the tone neutral and ordinary.** Write as a colleague would say it. Do not lean on words such as "each", "every", "all" or "never" for emphasis: "Projects appear here", not "Every project appears here".
7. **Show 1 action once.** When an empty state offers "New project", the page header does not offer it too.

For example, the empty global catalog of PV modules:

| Reader                                  | Title                                   | Text                                                                                                                          |
| --------------------------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Platform staff, in the admin console    | No PV modules in the global catalog yet | Import a PAN file to add a module that organisations can copy into their own catalog. (The "Import PAN file" button follows.) |
| A person in an organisation, in the app | No PV modules in the global catalog yet | Platform staff add modules here from PAN files. Your organisation can copy them.                                              |

An API problem has a reader too: a developer whose request failed. Its detail says what happened, then what to send instead.

When the right words are in doubt, look at the screen in its state (a screenshot) before writing.

## 2. Write it in the voice

Invoke `/rensaar-voice:rensaar-voice` before you write product text. In short: Indian English, sentence case, no contractions, numerals for counts, no "please" or "sorry", nothing the product says about itself. An error says what happened, then what to do. A button is a verb and its object: "Create project".

## 3. Put it in its catalog

| Who reads it                    | Catalog                                                                    | Used through                          |
| ------------------------------- | -------------------------------------------------------------------------- | ------------------------------------- |
| A person in the web app         | `web/messages/en.json`, grouped by screen (`projects.form.name`)           | `messages` from `web/lib/messages.ts` |
| A client of the API (a problem) | `messages/problems.properties` in `web-support`, or in a context's adapter | `ProblemFactory`                      |

In the web app, take it from the catalog; ESLint (`react/jsx-no-literals`) refuses text written in a component:

```tsx
import { messages } from "@/lib/messages";

<Field label={messages.projects.form.name}>
```

The site map (`packages/ui`) takes its words from the catalog as data: `words={messages.site}`. The typecheck fails when the catalog lacks a word that it needs.

The review components of `@rensaar/ui` take their words from the catalog too, under `site`, through `siteLabels()`. The library's own words are defaults. To change a sentence, change the catalog: it needs no design change and no library release ([ADR 044](../adr/044-the-app-owns-its-words.md)). A key that the library adds must be added to the catalog, or a test fails.

A value goes into a string through a `{placeholder}`, filled with `fill` from `web/application/projects/view.ts`: `"Use at most {limit} characters."`. Never build a sentence from pieces: word order differs between languages.

A field error that the backend reports is worded in the web app, by its code (`required`, `blank`, `too-long`, `not-positive`, `invalid`) in `projects.form.errors`: a new code needs a string there.

A test never pins the wording. An end-to-end test finds text by its key (`messages.projects.form.name`); a backend test checks a problem's `type` and the values in it, or reads the catalog. Changing a sentence then breaks no test.

## 4. Lint it

```bash
pnpm lint:voice
```

0 errors is the bar. A warning names an absolute word ("each", "every", "all"): keep it only when it is literally true.

## 5. Check

```bash
make verify
```
