# Project

- **State:** Proposed. The project as built in phase 3 is recorded here for the first time. Archiving, restoring and deleting are new and not built.
- **Subdomain:** Supporting (A1), because it names and groups the design work and is not where the product wins.
- **Domain expert:** Arun Patra
- **Issue:** [Issue 89](https://github.com/rensaar/solarlayout-groundmount/issues/89), step 3
- **Code:** `backend/contexts/project`. Creating, reading, listing and changing a project are built.

## Summary

A project is an organisation's named container for the design work for 1 solar plant. It holds the plant's name, description, notes and contracted capacity. Its site, and later its designs, belong to it by its ID and live in their own contexts. A project is active, archived or deleted. People work in an active project. An archived project is read only until someone restores it. A deleted project leaves every screen of its organisation, and its record is kept.

## Files

| File                         | Holds                                                                             |
| ---------------------------- | --------------------------------------------------------------------------------- |
| [interview.md](interview.md) | What the domain expert decided, and the assumptions that wait for their answer    |
| [glossary.md](glossary.md)   | The ubiquitous language                                                           |
| [model.md](model.md)         | The project, its details, its state, who may do what, and what other contexts see |
| [lifecycle.md](lifecycle.md) | How a project moves between active, archived and deleted                          |

There is no `sequences.md`: this is [the light path](../../learn/model-a-domain.md#the-light-path), and the 1 rule that crosses contexts is in [model.md](model.md#what-other-contexts-see).

## Decisions

| ADR                                                                       | Decides                                                                | State    |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------- | -------- |
| [030](../../adr/030-project-in-the-first-release.md)                      | The fields, their limits, the first operations and permissions         | Accepted |
| [031](../../adr/031-concurrency-idempotency-pagination-and-validation.md) | A change names the version it was made from                            | Accepted |
| [034](../../adr/034-admin-and-member-roles-only.md)                       | 2 roles: admin and member                                              | Accepted |
| [040](../../adr/040-site-has-its-own-identity.md)                         | A project has at most 1 site, and a project's site is archived with it | Accepted |
| [043](../../adr/043-one-change-in-progress-per-project.md)                | A project has at most 1 change in progress                             | Accepted |

Archiving and deleting need an ADR of their own, written when this model is agreed (O1).

## Relationships

They are also in the shared [context map](../context-map.md). This model changes none of them.

| Context         | Relationship                                                                    | Source  |
| --------------- | ------------------------------------------------------------------------------- | ------- |
| Site            | Holds its project's ID. A project has 0 or 1 site. Follows the project's state. | ADR 040 |
| Detailed Design | Will hold its project's ID, from phase 7. Follows the project's state.          | ADR 016 |
| Audit           | Receives what happened to a project, who did it and when                        | ADR 030 |

## Open questions

| ID  | Question                                                              | Why it matters                                                                  | Who can answer |
| --- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------- | -------------- |
| O1  | Does the decision to archive, then delete, get its own ADR?           | ADR 030 left it open, and ADR 040 says that a site is archived with its project | DDD session    |
| O2  | How does Site's own model record that an archived site can come back? | Site's lifecycle ends at Archived, which A4 changes                             | DDD session    |
| O3  | How long is a deleted project kept, and who may purge it?             | Left for later, as its own strategy (B5)                                        | Arun Patra     |
