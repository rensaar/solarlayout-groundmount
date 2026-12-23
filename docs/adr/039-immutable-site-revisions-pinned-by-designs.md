# 039. Immutable site revisions, pinned by designs, with stable plot and obstacle IDs

- Status: Accepted
- Date: 17 Dec 2026
- Deciders: Arun Patra
- Supersedes: none
- Amends: the Site and Detailed Design rows and the phase 5 and phase 7 rows in [the architecture document](../architecture/software-architecture.md#core-domain-model)
- Amended by: [ADR 053](053-the-import-takes-clear-matches.md), for when a plot or an obstacle keeps its ID

## Context and problem statement

A site's land changes after design work has started: a boundary is corrected, or a utility confirms a line's voltage. ADR 017 stops an equipment edit from changing an existing design, and no document said what a land edit does to one. This ADR answers how a design refers to its land, and what stays the same when the land is corrected.

## Decision drivers

- A change to the land must never change or invalidate an existing design by itself. An engineer may have spent hours on it.
- A user must be able to compare 2 states of the land plot by plot.
- An aggregate stays small, and outside references point to aggregates only.

## Considered options

1. Immutable site revisions, each its own aggregate, pinned by designs. Plots and obstacles keep their IDs from 1 revision to the next.
2. 1 editable site, which designs refer to directly.
3. A copy of the land inside each design.
4. Revisions as entities inside the `Site` aggregate.

## Decision outcome

Chosen option: "immutable site revisions, each its own aggregate", because it meets all 3 drivers. Option 2 lets a boundary edit change finished designs. Option 3 loses the link to the land, so nothing can show what changed. Option 4 makes a design refer to something inside another aggregate, and the site grows without limit.

- **Revision:** each confirmed change makes the next `SiteRevision`, named by its `SiteId` and number. It never changes. `Site` decides the next number.
- **Pinning:** a design holds the `SiteId` and the number of 1 revision. It moves to a newer one only when the user asks, with an impact report that flags elements and never deletes or moves them. Detailed Design owns the move.
- **IDs:** a `PlotId` or an `ObstacleId` means the piece of land or the thing on it, not its exact shape. An ID is kept when the shape is identical, or when the user confirms a proposed match. An ID goes to at most 1 shape.
- **Transaction:** confirming a `SiteImport` changes the import, the site and its new revision in 1 transaction. This is the only exception to 1 aggregate per transaction: the user waits for the result, and all 3 belong to this context. A second exception takes a new ADR.

### Consequences

Good:

- An existing design keeps the exact land it was made with.
- A later revision can be compared with an earlier one plot by plot.

Bad:

- Each revision holds its full set of plots and obstacles, so storage grows with each change.
- The user must answer each proposed match when importing a file again.

**Cost of reversing it:** high after phase 7. Each design would have to be moved from its pinned revision to live land, and the shapes it was made with would be lost. Adding pinning or stable IDs later is worse: the history to rebuild them from would not exist.

### Confirmation

- Domain tests prove that a revision cannot be changed, that the next number is the current one plus 1, and that no ID is used twice in a revision.
- A persistence test proves that a failed confirmation leaves the import, the site and the revisions as they were.
- The phase 7 exit check: a new site revision changes no existing design.

## More information

- [The Site model](../domain/site/model.md), [its lifecycle](../domain/site/lifecycle.md) and [its flows](../domain/site/sequences.md)
- [The Site interview](../domain/site/interview.md): B4, B5, Q13, Q24, Q25, Q31, Q36
- Related: [017](017-immutable-equipment-spec-revisions.md), [031](031-concurrency-idempotency-pagination-and-validation.md), [040](040-site-has-its-own-identity.md)
