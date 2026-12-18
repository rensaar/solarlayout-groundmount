# 044. The app owns its words

- Status: Accepted
- Date: 19 Dec 2026
- Deciders: Arun Patra
- Supersedes: none
- Amends: none

## Context and problem statement

The map and review components in `@rensaar/ui` come with words: the SiteWords card of the design system, and `SITE_WORDS` in the library. The app shows its own catalog in their place, but a new or changed sentence went to the design system first. It then took a design version, a library release and an upgrade here before a user could read it. [rensaar-ui#92](https://github.com/rensaar/rensaar-ui/issues/92) did that for 1 sentence. This ADR answers who decides the words that a user of this product reads.

## Decision drivers

- A sentence often changes because a domain rule changed, so it belongs in the same pull request as the rule.
- The words follow the glossary, which is in this repository.
- A user never reads a word that nobody here has reviewed.

## Considered options

1. The app owns its words, and the library holds defaults.
2. The design system owns the words of its components, and the app copies them.

## Decision outcome

Chosen option: "the app owns its words", in the words of Arun Patra: "The app owns its words. They live in web/messages/en.json, follow Rensaar Voice V1 and the glossary, pass the voice linter, and are reviewed in the app's pull request. SiteWords in the library holds defaults only. Claude Design is asked only about how something looks or behaves." Option 2 makes 1 sentence wait for 2 other repositories.

This reverses an earlier choice, which no ADR recorded, that words go into SiteWords first.

- The catalog may say something else than `SITE_WORDS` under the same key. The 2 are not kept in step.
- Every key of `SITE_WORDS` is in the catalog.

The first sentence to change this way is the alert for a draft that is out of date. It told the user to import the file again, which is not offered while a change is in progress ([ADR 043](043-one-change-in-progress-per-project.md)).

### Consequences

Good:

- A sentence changes with the rule it describes, in 1 pull request.

Bad:

- The design system's cards can show a sentence that the product no longer uses. The catalog is the one to read.
- Another Rensaar app that uses the same components writes its own words, or takes the defaults.

**Cost of reversing it:** low. The catalog already has a key for each word.

### Confirmation

- `web/components/site/site-labels.test.ts` fails when a key of `SITE_WORDS` is not in the catalog.
- `pnpm lint:voice` checks the catalog in `make verify`.

## More information

- [Add a string](../how-to/add-a-string.md)
- Related: [035](035-web-design-system-and-clerk-look.md), which keeps the Rensaar Web Design System as the authority on how a screen looks
