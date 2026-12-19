# Site: lifecycle

How a site import and a site move from state to state, what moves them, and what is allowed in each state.

**Draft and revision.** A draft is not a revision. The draft lives in a site import; the site itself never holds one. Only a confirmed draft makes a site revision, so a design can pin only confirmed land.

**Project and site.** A project starts with no site. The first confirmation creates the site, at revision 1. A project has 0 or 1 site for now (Q6).

**Site and site revision.** A site revision has no states: it is created once and never changes. Only the site moves on, by pointing to a newer number.

## Site import

Status: Agreed, 20 Dec 2026, Arun Patra

```mermaid
stateDiagram-v2
  direction LR
  [*] --> Draft : import a file, or edit the current revision
  Draft --> Draft : accept a suggested outline, mark shapes, join points, resolve a defect, undo a repair, answer a match, check the obstacles, undo or redo a change
  Draft --> Confirmed : confirm
  Draft --> Discarded : discard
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

| State     | What is allowed                                                                                                                                                                                                                                     | What is refused                                                                                                                                                                                                                                                                                                       |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Draft     | Accept a suggested outline, mark shapes, leave out the rest inside a plot, join points, resolve a defect, undo a repair, answer a proposed match, say that the obstacles are checked, undo the last change, redo an undone change, confirm, discard | Confirm, while a defect is open in a used shape, an obstacle has no type or height, a proposed match has no answer, there is no plot, or the site has a newer revision than the draft started from. Undo, when there is no change left to undo. Redo, when nothing was undone, or the user made a new change after it |
| Confirmed | Read                                                                                                                                                                                                                                                | Any change. It is the record of where the revision came from.                                                                                                                                                                                                                                                         |
| Discarded | Read                                                                                                                                                                                                                                                | Any change                                                                                                                                                                                                                                                                                                            |

A file that cannot be read, or that holds no usable shape, is rejected when it arrives and makes no draft (Q10). A file with survey points only does make a draft (Q29).

A project has at most 1 draft open, however it was started (Q58, [ADR 043](../../adr/043-one-change-in-progress-per-project.md)). Confirming or discarding it lets the next one start. Until then the project and site pages offer only Continue, which opens the draft. Discard is offered only inside the review (Q59). A second draft is refused (Q60).

A draft from the current revision allows less: change a name or an obstacle's facts, confirm, or discard. Its shapes cannot change (Q36).

Undo reverses the last change, as often as needed, and Redo brings it back until the user makes a new change (Q78). Confirming and discarding are not undone.

Shapes that are not marked do not stop the confirmation. They are left out, and the user sees how many before confirming (Q26).

## Site

Status: Agreed, 17 Dec 2026, Arun Patra

```mermaid
stateDiagram-v2
  direction LR
  [*] --> Active : confirm the first draft, revision 1
  Active --> Active : confirm a later draft, next revision
  Active --> Archived : archive with its project
  Archived --> [*]
  note right of Archived
    Not in phase 5. Its revisions
    stay readable where pinned.
  end note
```

| State                     | What is allowed                                         | What is refused                  |
| ------------------------- | ------------------------------------------------------- | -------------------------------- |
| Active                    | Confirm a draft into a new revision, read each revision | A change to an existing revision |
| Archived (not in phase 5) | Read each revision                                      | A new revision                   |

- A change to an existing site also goes through a draft (A8). In phase 5 there are 2 ways. Importing a file again can change the shapes: the review shows what changed against the current revision, and the user confirms which plots are corrections of existing ones (Q24). Editing the current revision without a file changes names and obstacle facts only (Q36).
- A site is archived only with its project, and its revisions are kept (A12).
