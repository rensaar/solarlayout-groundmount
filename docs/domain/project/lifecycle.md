# Project: lifecycle

How a project moves from state to state, what moves it, and what is allowed in each state. Only the project has these states: its site and its designs follow it, and record no state of their own (A4).

## Project

Status: Agreed, 22 Dec 2026, Arun Patra

```mermaid
stateDiagram-v2
  direction LR
  [*] --> Active : create
  Active --> Active : change the details or the contract
  Active --> Archived : archive
  Archived --> Active : restore
  Archived --> Deleted : delete
  note right of Archived
    Read only, with its site.
    A change in progress waits.
  end note
  note right of Deleted
    Not found by its users.
    The record is kept.
  end note
```

| State    | What is allowed                                                                     | What is refused                                                                                                                                                                      |
| -------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Active   | Read, change the details or the contract, work on its site and its designs, archive | Restore. Delete, because a project is archived first (B1).                                                                                                                           |
| Archived | Read the project, its site and each site revision. Restore. Delete, for an admin.   | A change to the details or the contract. A new import, or any change, confirmation or discard of the change in progress (A5). Archive. The answer says that the project is archived. |
| Deleted  | Nothing, for its users                                                              | Everything, with the answer "not found" (A6)                                                                                                                                         |

- There is no way back from Deleted for the organisation's own people. A staff screen for deleted projects, how long they are kept, and purging come later (B5, O3).
- A project never goes from Active to Deleted in 1 step (B1).
- Archiving, restoring and deleting each name the version they were made from, as a change to the details does (ADR 031). Someone who acts on a page that is out of date is told so.
