# 043. A project has at most 1 change in progress in each context with a draft

- Status: Accepted
- Date: 19 Dec 2026
- Deciders: Arun Patra
- Supersedes: none
- Amends: none

## Context and problem statement

A context can let the user prepare a change as a draft, and confirm it later. In Site, a land file starts a draft, and so does editing names and facts, and a project could have any number of them open. Confirming 1 draft made the site's next revision, so each other draft came from an older revision and could no longer be confirmed. The work in it was lost, and nothing had warned the user. This ADR answers how many drafts a project can have open, in Site and in each context that has a draft later.

## Decision drivers

- More than 1 open draft is confusing and invites trouble.
- The user does not lose work, and does not meet a refusal or a choice that the screen could have avoided.
- For now the product has a single licence and a single user. Several people do not edit the same work.
- The rule is the same in every context with a draft, so a user learns it once.

## Considered options

1. At most 1 change in progress. While there is one, the pages outside its review offer only Continue.
2. At most 1 change in progress, and the user who starts a second one is refused, or is asked whether to discard the first.
3. Several drafts, with a warning that confirming 1 ends the others.

## Decision outcome

Chosen option: "at most 1, and the pages outside its review offer only Continue", because the user then does not normally meet a refusal or a choice, and confirming 1 change cannot end another. Option 2 lets the user start something and stops them afterwards. Option 3 keeps the confusion, and the work in each other draft is still lost.

- A project has at most 1 change in progress in a context: 1 open draft, however it was started.
- While a change is in progress, the pages outside its review offer only Continue, which opens it. Discard is offered only inside the review, where the user sees the work. The ways to start a change come back when it is confirmed or discarded.
- The backend refuses a second draft anyway, as a safety net for a double click, 2 tabs or 2 requests at the same moment. 1 domain policy states the rule, and a guard in the database holds it for 2 requests at the same moment.
- The API says whether a change is in progress, so the screens work nothing out.
- The rule is written here once, and the model of each context with a draft cites it.

Site is the first context to follow it. A project that already has more than 1 open site import keeps the most recently changed one. The others are discarded, not deleted, so they can still be read. Detailed Design follows the rule when it is modelled, if it has drafts.

The rule is about drafts of a change. Several scenarios, or several design revisions, are not several drafts.

### Consequences

Good:

- The user sees the 1 change that is open, and cannot lose its work by confirming another.
- Each context with a draft behaves the same way.

Bad:

- To start a new import, the user first confirms or discards the open change. Discard asks for confirmation, because the work in the draft cannot be continued after it.
- 2 people cannot prepare changes to the same project at the same time. This is accepted while the product has a single user. Drafts for several people are looked at again when full B2B teams arrive, by a new ADR.

**Cost of reversing it:** low. The limit is 1 rule and 1 guard in the database for each context, but each screen that assumes 1 change in progress needs a review.

### Confirmation

For each context with a draft:

- An application test proves that a second draft is refused, for each way to start one.
- A persistence test proves that 2 requests at the same moment make 1 draft.

## More information

- [Issue 61](https://github.com/rensaar/solarlayout-groundmount/issues/61)
- [The Site model](../domain/site/model.md#site-import) and [its lifecycle](../domain/site/lifecycle.md#site-import)
- [The Site interview](../domain/site/interview.md#1-change-in-progress): Q58 to Q63
- Related: [039](039-immutable-site-revisions-pinned-by-designs.md), [040](040-site-has-its-own-identity.md), whose limit of 1 site per project is held in the same way
