# 054. A change to a site draft reads and reviews the whole draft

- Status: Accepted
- Date: 24 Dec 2026
- Deciders: the DDD session
- Supersedes: none
- Amends: rule 4 of [050](050-time-and-memory-have-limits.md), for the site import only

## Context and problem statement

[ADR 050](050-time-and-memory-have-limits.md), rule 4, says that an edit works out again only what it affects. A change to a site draft does more: it loads each shape of the draft, and reviews all of them again. This ADR answers whether the site import may do so.

## Considered options

1. Load and review the whole draft on each change.
2. Load and review only what the change affects.

## Decision outcome

Chosen option: "load and review the whole draft", because the work is small and a site changes seldom. At the largest size, 15,672 shapes, the review takes 0.13 s for a first import and 0.20 s for a corrected file. Option 2 needs a second way to work out each notice, and the 2 ways could give different answers.

This exception is for the site import only. A person edits a design far more often than a site, so rule 4 holds for a design.

### Consequences

Good:

- 1 piece of code reviews a draft, so the first review and each later one agree.

Bad:

- The time of a change grows with the size of the file, and not with the size of the change.

### Confirmation

- A pull request that changes the review gives its time at the largest size, as [Keep geometry fast](../how-to/keep-geometry-fast.md) asks.

## More information

- [Issue 117](https://github.com/rensaar/solarlayout-groundmount/issues/117), with the measurements
