# 049. A site can be removed, and its record is kept

- Status: Accepted
- Date: 22 Dec 2026
- Deciders: Arun Patra (that a site can be removed, that its revisions are kept, and that a removal is refused when a design uses the site); the DDD session (the technical parts)
- Supersedes: none
- Amends: [ADR 040](040-site-has-its-own-identity.md) (what "0 or 1 site" counts), [ADR 039](039-immutable-site-revisions-pinned-by-designs.md) (a second exception to 1 aggregate per transaction) and [ADR 043](043-one-change-in-progress-per-project.md) (a second way for a change in progress to end)

## Context and problem statement

Before a bid is final, the land of a project can be replaced by an entirely different one. ADR 040 gives a project at most 1 site, and no ADR lets a site end. Arun Patra decided on 22 Dec 2026 that a site can be removed, that its revisions stay in our records, and that it is refused once a design has been built on it. This ADR answers what a removal does to the site, to an open draft and to the next import.

## Decision drivers

- A removed site's revisions stay in our records.
- A design never loses the land it was made with.
- The next site must not be mistaken for the removed one.
- No draft is left that belongs to a site that is gone.

## Considered options

1. The site gets the state "removed". The next import makes a new site, with its own ID, at revision 1.
2. The same site is emptied, and the next import makes its next revision.
3. The site and its revisions are erased.

## Decision outcome

Chosen option: "the state removed, then a new site", because ADR 040 already gives a site its own ID, so a new site costs nothing. Option 2 needs a revision with no plot, which the model forbids, and it would say that different land is the same site. Option 3 loses the record that must stay.

- **Limit:** a project has 0 or 1 site that is not removed. The domain policy and the guard in the database count only those.
- **Revisions:** they do not change. The site and its revisions answer "not found" to the organisation's people, like a deleted project (ADR 046).
- **Designs:** a removal is refused once a design uses a revision of the site. Site asks Detailed Design through its published API. Detailed Design arrives in phase 7, and until then no design exists.
- **Open draft:** it is discarded with the site, in the same transaction. This is the second exception to 1 aggregate per transaction, for the same reasons as the first: the user waits for the result, and both belong to this context. ADR 043 offers Discard only inside the review. The question before a removal names the draft, so the user knows that it ends.
- **Permission:** `site:manage`, for admins and members.
- **History:** who removed the site, and when, goes to the audit record, with the event `site.removed`.

A site still records no state for archiving (ADR 046): it follows its project. An archived project's site cannot be removed, because nothing in that project can change.

### Consequences

Good:

- A project can start again with other land, and its name, contract and notes stay.
- The earlier land can still be found in our records.

Bad:

- A site removed by mistake cannot be brought back by the user. The question before it says so, and the file can be imported again.
- Each query for a project's site must leave out the removed ones. The guard in the database does not catch a query that forgets.

### Confirmation

- Domain tests prove that a removed site refuses a new revision, and that a project with only removed sites can get a new one.
- An application test proves that an open draft is discarded with its site.
- A persistence test proves that a removal and a confirmation at the same moment leave no draft confirmed into a removed site.
- When Detailed Design is built, an application test proves that a site in use is not removed.

## More information

[ADR 038](038-site-import-takes-kml-and-kmz-first.md) stays as it is. Drawing a plot by hand is still in the backlog. Drawing an obstacle by hand arrives with the same change to the Site model as this ADR (Q87).

- [The Site model](../domain/site/model.md), [its lifecycle](../domain/site/lifecycle.md#site) and [the flow "Remove a site"](../domain/site/sequences.md#remove-a-site)
- [The Site interview](../domain/site/interview.md): Q86, Q90, A77 to A79, A92, A93
- Related: [039](039-immutable-site-revisions-pinned-by-designs.md), [040](040-site-has-its-own-identity.md), [043](043-one-change-in-progress-per-project.md), [046](046-archive-then-delete-a-project.md)
