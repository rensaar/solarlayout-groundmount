# 053. The import takes each clear match, and the user can change it

- Status: Accepted
- Date: 23 Dec 2026
- Deciders: Arun Patra, who left the matching to the DDD session (Q100)
- Supersedes: none
- Amends: the IDs rule of [039](039-immutable-site-revisions-pinned-by-designs.md)

## Context and problem statement

[ADR 039](039-immutable-site-revisions-pinned-by-designs.md) keeps a plot's ID when the shape is identical, or when the user confirms a proposed match. In the test pass of 23 Dec 2026, a corrected land file asked 1 question for each plot and each obstacle that had moved. The largest sample file, imported over its own site, matched none of its 2 plots, because each was joined from lines and only single shapes were compared. This ADR answers who decides that a shape in a new file is a plot or an obstacle that the site has.

## Decision drivers

- The user does 1 thing at a time and sees only what that needs. The complexity is on our side.
- A plot keeps its ID when its land is the same, because designs refer to it.
- The same file imported again changes nothing.

## Considered options

1. The import takes each clear match itself, shows what changed, and lets the user change a match.
2. The import proposes each match, and the user confirms it, as in ADR 039.
3. The import takes only identical shapes, and every other shape is new.

## Decision outcome

Chosen option: "the import takes each clear match itself", because it meets all 3 drivers. Option 2 asks what the user can see in the list of changes. Option 3 gives a corrected plot a new ID, so a design loses its land.

- **IDs:** an ID is kept when the import or the user matches a shape with the plot or obstacle. No match waits for an answer, and no match stops a confirmation. An ID still goes to at most 1 shape.
- **A clear match** covers at least half of the plot, or lies within 10 m for a line or a point. For a plot, the import compares single areas and suggested outlines, joined ones too. The likeliest wins: the shared area, divided by the area that the 2 cover together.
- **No land twice:** an outline and an area inside it are not both taken, unless both are identical to plots that the site has.
- **Pieces last:** the largest piece of a split plot takes the ID, only when nothing else matched the plot.
- **The user's word stays:** the import takes no other match for a plot or obstacle whose match the user took away.
- **Different land:** when no plot matches as the draft starts, the import says so, and the review has the steps of a first import.
- **Drafts that are open at the change:** a draft from a file over a site is discarded, because its matches were made by the old rule. Its uploaded file, the site and the project stay.

### Consequences

Good:

- A corrected file needs no answers when its shapes are clear.
- A plot joined from many lines or areas keeps its ID.

Bad:

- The import can take a wrong match, and an obstacle then keeps the facts of another. The list of changes names each match, with the old and the new area of a plot, and the user can change it.
- Among points that stand closer together than they moved, the nearest is not always the right one.

### Confirmation

- Domain tests prove the rule on drawn cases: 2 plots that touch, a joined plot, 1 parcel of many, a split plot, moved obstacles and different land.
- A growth test proves that the work grows with the number of shapes ([ADR 050](050-time-and-memory-have-limits.md)).

## More information

- [The Site model](../domain/site/model.md) and [its flows](../domain/site/sequences.md)
- [The Site interview](../domain/site/interview.md): Q24, Q31, Q39, Q65, Q67, Q100, A106 to A120
- Related: [039](039-immutable-site-revisions-pinned-by-designs.md), [043](043-one-change-in-progress-per-project.md), [050](050-time-and-memory-have-limits.md)
