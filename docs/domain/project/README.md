# Project

- **State:** Agreed, 22 Dec 2026, Arun Patra, in [pull request 91](https://github.com/rensaar/solarlayout-groundmount/pull/91). The assumptions in [interview.md](interview.md) stay assumptions. The project as built in phase 3 is recorded here for the first time. The contract, and archiving, restoring and deleting, were built after it, in step 3 of issue 89.
- **Subdomain:** Supporting (A1), because it names and groups the design work and is not where the product wins.
- **Domain expert:** Arun Patra
- **Issue:** [Issue 89](https://github.com/rensaar/solarlayout-groundmount/issues/89), step 3
- **Code:** `backend/contexts/project`. The model is built, except purging, which is not designed yet (O3).

## Summary

A project is an organisation's named container for the design work for 1 solar plant. It holds the plant's name, description and notes, and its contract: the kind of contract and the contracted AC capacity. Its site, and later its designs, belong to it by its ID and live in their own contexts. A project is active, archived or deleted. People work in an active project. An archived project is read only until someone restores it. A deleted project leaves every screen of its organisation, and its record is kept.

## Files

| File                         | Holds                                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------------------ |
| [interview.md](interview.md) | What the domain expert decided, and the assumptions that wait for their answer             |
| [glossary.md](glossary.md)   | The ubiquitous language                                                                    |
| [model.md](model.md)         | The project, its details, contract and state, who may do what, and what other contexts see |
| [lifecycle.md](lifecycle.md) | How a project moves between active, archived and deleted                                   |

There is no `sequences.md`: this is [the light path](../../learn/model-a-domain.md#the-light-path), and the 1 rule that crosses contexts is in [model.md](model.md#what-other-contexts-see).

## Decisions

| ADR                                                                       | Decides                                                                                | State    |
| ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | -------- |
| [030](../../adr/030-project-in-the-first-release.md)                      | The fields, their limits, the first operations and permissions                         | Accepted |
| [031](../../adr/031-concurrency-idempotency-pagination-and-validation.md) | A change names the version it was made from                                            | Accepted |
| [034](../../adr/034-admin-and-member-roles-only.md)                       | 2 roles: admin and member                                                              | Accepted |
| [040](../../adr/040-site-has-its-own-identity.md)                         | A project has at most 1 site                                                           | Accepted |
| [043](../../adr/043-one-change-in-progress-per-project.md)                | A project has at most 1 change in progress                                             | Accepted |
| [046](../../adr/046-archive-then-delete-a-project.md)                     | A project is archived first, then deleted, and its record is kept. Amends 030 and 040. | Accepted |
| [047](../../adr/047-a-project-has-a-contract.md)                          | A project has at most 1 contract, with a kind and the AC capacity. Amends 030.         | Accepted |
| [048](../../adr/048-v1-may-break-until-first-client.md)                   | A breaking change may stay on `/v1` until the first deployment or outside client       | Accepted |

## Relationships

They are also in the shared [context map](../context-map.md). This model changes none of them.

| Context         | Relationship                                                                    | Source      |
| --------------- | ------------------------------------------------------------------------------- | ----------- |
| Site            | Holds its project's ID. A project has 0 or 1 site. Follows the project's state. | ADR 040, A4 |
| Detailed Design | Will hold its project's ID, from phase 7. Follows the project's state.          | ADR 016     |
| Audit           | Receives what happened to a project, who did it and when                        | ADR 030     |

## Open questions

| ID  | Question                                                                               | Why it matters                                                               | Who can answer |
| --- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | -------------- |
| O3  | How long is a deleted project kept, and who may purge it?                              | Left for later, as its own strategy (B5)                                     | Arun Patra     |
| O4  | What do the tariff, the tender's details and uploaded files (bid, contract, RFS) need? | Left for later (B8, B11, B12). The model holds no place for them until then. | Arun Patra     |

Answered by the DDD session on 22 Dec 2026:

| ID  | Question                                                              | Answer                                                                                                                |
| --- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| O1  | Does the decision to archive, then delete, get its own ADR?           | Yes: ADR 046 for archive, restore and delete, and ADR 047 for the contract.                                           |
| O2  | How does Site's own model record that an archived site can come back? | A site records no state of its own. It follows its project ([Site's lifecycle](../site/lifecycle.md#site), Site A76). |
