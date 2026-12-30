# Site: lifecycle

How a site import and a site move from state to state, what moves them, and what is allowed in each state.

**Draft and revision.** A draft is not a revision. The draft lives in a site import; the site itself never holds one. Only a confirmed draft makes a site revision, so a design can pin only confirmed land.

**Project and site.** A project starts with no site. The first confirmation creates the site, at revision 1. A project has 0 or 1 current site for now (Q6). When a site is removed, the project has no current site again, and the next first confirmation creates a new one (Q86, A77).

**Site and site revision.** A site revision has no states: it is created once and never changes. Only the site moves on, by pointing to a newer number, or ends, when it is removed.

## Site import

Status: Agreed, 29 Dec 2026, Arun Patra

```mermaid
stateDiagram-v2
  direction LR
  [*] --> Draft : import a file, or edit the current revision
  Draft --> Draft : accept a suggested outline, mark shapes, join points, resolve a defect, undo a repair, solve an overlap, change a match, check the obstacles, add, redraw or remove an obstacle, undo or redo a change
  Draft --> Confirmed : confirm
  Draft --> Discarded : discard, or remove the site
  Confirmed --> [*]
  Discarded --> [*]
  note left of Draft
    Starts only when the project
    has no other open draft.
  end note
  note right of Confirmed
    Makes 1 site revision.
  end note
```

| State     | What is allowed                                                                                                                                                                                                                                                          | What is refused                                                                                                                                                                                                                                                                    |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Draft     | Accept a suggested outline, mark shapes, join points, resolve a defect, undo a repair, solve an overlap of 2 plots, change a match, say that the obstacles are checked, add, redraw or remove an obstacle, undo the last change, redo an undone change, confirm, discard | Confirm, while the boundary is not done, plots overlap, an obstacle has an open defect or no type, or the site has a newer revision than the draft started from. Undo, when there is no change left to undo. Redo, when nothing was undone, or the user made a new change after it |
| Confirmed | Read                                                                                                                                                                                                                                                                     | Any change. It is the record of where the revision came from.                                                                                                                                                                                                                      |
| Discarded | Read                                                                                                                                                                                                                                                                     | Any change                                                                                                                                                                                                                                                                         |

A file that cannot be read, or that holds no usable shape, is rejected when it arrives and makes no draft (Q10). A file with survey points only does make a draft (Q29).

A project has at most 1 draft open, however it was started (Q58, [ADR 043](../../adr/043-one-change-in-progress-per-project.md)). Confirming or discarding it lets the next one start. Until then the project and site pages offer only Continue, which opens the draft. Discard is offered only inside the review (Q59). Going back from Edit site with nothing changed discards the draft without a question (A147). Removing the site also ends the draft, and the question before it says so (A79). A second draft is refused (Q60).

A draft from the current revision has no shapes to mark, repair or match. The user changes names and obstacle facts (Q36), adds and removes obstacles (Q87), redraws one that was added by hand (A85), then confirms or discards. Plots change only with a file, except to solve an overlap: the strips are fixed when the draft starts, and the user solves the rest (A141, A142).

In a draft from a file, the obstacles that were added by hand and are on the new land are kept, and the others are dropped (Q88). The user can remove a kept one.

Undo reverses the last change, as often as needed, and Redo brings it back until the user makes a new change (Q78). Confirming and discarding are not undone.

Shapes that are not marked do not stop the confirmation. They are left out, and 1 quiet line on the last step says how many there are (Q26, Q102).

A draft from a corrected file starts with its matches, its suggested plots and its suggested obstacles taken (A106, A111). The user checks what changes, and can change a match or leave a shape out. A draft of different land starts as a first import does (A109).

## Site

Status: Agreed, 22 Dec 2026, Arun Patra

```mermaid
stateDiagram-v2
  direction LR
  [*] --> Active : confirm the first draft, revision 1
  Active --> Active : confirm a later draft, next revision
  Active --> Removed : remove, unless a design uses it
  Removed --> [*]
  note right of Active
    Read only while its
    project is archived.
  end note
  note right of Removed
    The site and its revisions
    are kept in our records.
  end note
```

| State   | What is allowed                                                          | What is refused                                                                                                                                 |
| ------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Active  | Confirm a draft into a new revision, read each revision, remove the site | A change to an existing revision. Removing the site once a design uses one of its revisions (Q86, A93), or while its project is archived (A76). |
| Removed | Nothing. It answers "not found", and its record is kept (A92).           | Reading it, a new revision, bringing it back                                                                                                    |

- A change to an existing site also goes through a draft (A8). In phase 5 there are 2 ways. Importing a file again can change the shapes: the review shows what changed against the current revision, with each plot that is a correction of an existing one matched by the import (Q24, A106). The user can change a match. Editing the current revision without a file changes names and obstacle facts (Q36), and adds, changes and removes obstacles (Q87).
- Removing asks first, because it cannot be undone. A draft that is open is discarded with the site (A79). The project then has no current site, and its next import makes a new one at revision 1 (A77).
- A draft that is confirmed at the same moment as its site is removed is refused, or is confirmed first and removed with the site.
- A site records no state for archiving. It follows its project (A76): while the project is archived, the site and its revisions can be read and nothing can change, a draft included. After a restore, the work continues. Once the project is deleted, its site is not found either. The site and its revisions are kept in each case. See [Project's lifecycle](../project/lifecycle.md).
