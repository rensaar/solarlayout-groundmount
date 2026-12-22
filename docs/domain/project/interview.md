# Project: domain interview record

This file records what the domain expert, Arun Patra, has said about Project, for [issue 89](https://github.com/rensaar/solarlayout-groundmount/issues/89). It holds answers, not conclusions: the model is in [model.md](model.md) and [lifecycle.md](lifecycle.md), and decisions go in ADRs.

Each statement has 1 of 3 states:

- **Working:** the current best understanding from the domain expert. It can change.
- **Assumption:** suggested by Claude or an engineer, not stated by the domain expert. It names what would prove it wrong.
- **Agreed:** accepted by the domain expert after discussion, with the date.

IDs are never reused: B for statements from an input, A for assumptions, Q for answers, O for open questions. Another context cites them with a prefix, such as "Project A1".

## Input 1: archive and delete, 22 Dec 2026

Source: Arun Patra, passed on in writing by the DDD session in issue 89, step 3. The words in quotation marks are Arun Patra's; the rest is the DDD session's record of the decision.

| ID  | Statement                                                                                                                                                                      | State   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| B1  | "both archive and delete options should be there. If you suggest they archive first and they delete later, that is absolutely fine". A project is active, archived or deleted. | Working |
| B2  | There is a way "to view archived as well". People can view archived projects and restore one.                                                                                  | Working |
| B3  | Archiving takes an active project out of the main list. Deleting is offered only on an archived project, asks first, and takes the project off every screen of its users.      | Working |
| B4  | Admins and members can archive and restore. Only admins can delete.                                                                                                            | Working |
| B5  | "soft deletes are better", so that there is "a complete record in the backend as what happened". Nothing is erased. Retention and purging come later, as their own strategy.   | Working |

## Input 2: the contract, 22 Dec 2026

Source: Arun Patra, passed on in writing by the DDD session in its [review of pull request 91](https://github.com/rensaar/solarlayout-groundmount/pull/91). The words in quotation marks are Arun Patra's; the rest is the DDD session's record. It agrees with what they first said on 17 Dec 2026 (Site B2 and B3), and it answers Site O20.

| ID  | Statement                                                                                                                                                                                                                                                      | State   |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| B8  | Contract is a concept of its own, 1 for each project. It has a kind (tender, PPA or captive) and the contracted AC capacity. Tariff, tender details and files come later.                                                                                      | Working |
| B9  | On tenders: "They are doing it probably for a particular tender, that they won."                                                                                                                                                                               | Working |
| B10 | On commercial and industrial (C&I) projects: "they usually have their own land, and they want to plan for a particular kind of AC capacity in mind, that I know for sure. Because nobody designs plants without knowing ... what actually they want to build." | Working |
| B11 | On the tariff: "in ground mount we really don't care about the tariff other than read only purpose". They do not know yet whether it will enter a calculation.                                                                                                 | Working |
| B12 | Later, people may upload bid files, contract files and the RFS. "But let's not get ahead of ourselves."                                                                                                                                                        | Working |

## Input 3: the project as built

Source: [ADR 030](../../adr/030-project-in-the-first-release.md) and `backend/contexts/project`, phase 3. The 2 platform engineers decided these, and the ADR is accepted. They are recorded here so that the model is complete.

| ID  | Statement                                                                                                                                            |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| B6  | A project has a name. Its description, notes and contracted capacity (AC) are optional, because a project often starts before its capacity is known. |
| B7  | 2 projects may have the same name.                                                                                                                   |

## Where the inputs differ from the repository

Recorded first, then settled by the DDD session's review on 22 Dec 2026. The decisions are in ADR 046 and ADR 047.

| Topic               | Input                                                            | Repository                                                                                                                                                                                                          |
| ------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| An archived site    | Only the project changes state (A4), and it can be restored (B2) | [ADR 040](../../adr/040-site-has-its-own-identity.md) and Site A12 said that a site is archived with its project, with no way back. Settled: a site records no state of its own and follows its project (Site A76). |
| Contracted capacity | On the contract (B8)                                             | On the project's details ([ADR 030](../../adr/030-project-in-the-first-release.md)). Settled: it moves to the contract, with the same meaning (A19).                                                                |

## Batch 1: archive, restore and delete

Suggested answers, 22 Dec 2026. A2 to A8 are the DDD session's design, from issue 89. A1 and A9 to A13 were added while drafting this model. All are assumptions until the domain expert accepts them.

| ID  | Assumption                                                                                                                                                           | What would prove it wrong                                                                                        |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| A1  | Project is a supporting context.                                                                                                                                     | Customers choose the product for how it manages projects.                                                        |
| A2  | Active, archived and deleted are states of the project itself, changed by archiving, restoring and deleting.                                                         | A project must be in 2 of these states at once, or needs a further one, such as on hold.                         |
| A3  | Who did it, and when, goes to the audit record that already exists. The project does not keep a second history.                                                      | People must see that history on the project's own page.                                                          |
| A4  | Only the project changes state. Its site, its imports and later its designs follow it, and are not marked 1 by 1.                                                    | Someone needs to archive a site or a design while its project stays active.                                      |
| A5  | An archived project is read only until it is restored, a change in progress on its site included. The change waits and can be continued after the restore.           | People need to finish a change, or correct a detail, without restoring the project.                              |
| A6  | A deleted project answers "not found" to its users, like one that never existed.                                                                                     | People who follow an old link must learn that the project was deleted.                                           |
| A7  | Archiving, restoring and deleting each have a permission of their own.                                                                                               | The 3 are always given and taken away together.                                                                  |
| A8  | The question before deleting says that people can no longer open the project and cannot restore it themselves. It does not say that data is erased.                  | Customers must be told in the product that the record is kept.                                                   |
| A9  | A project can be archived at any time, with a change in progress or without a site.                                                                                  | Archiving with an open change loses work, or people expect to be stopped.                                        |
| A10 | The date of the last change means the details or the contract. Archiving and restoring do not move it. An archived project also shows the date when it was archived. | People sort or search by the last activity of any kind.                                                          |
| A11 | A restored project returns as it was: same ID, details, site, revisions and change in progress.                                                                      | Something must be checked or renewed on return, such as a name that is now taken. Names need not be unique (B7). |
| A12 | An archived project can be archived again after a restore, as often as needed.                                                                                       | A customer wants archiving to be a final step.                                                                   |
| A13 | A design that is read by its own link follows its project: readable while the project is archived, not found once it is deleted.                                     | An issued design must stay readable to the customer after its project is deleted. Checked again in phase 7.      |

### Review by the DDD session

On 22 Dec 2026 the DDD session accepted A1 to A12 as its design. A13 stays, and is checked again in phase 7, because an issued design may need to stay readable. All 13 stay assumptions.

## Batch 2: the contract

Suggested by the DDD session, 22 Dec 2026, from B8 to B12.

| ID  | Assumption                                                                                                                                                                                                    | What would prove it wrong                                                                                |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| A14 | The contract is a part of the project, with no life of its own. A project has at most 1.                                                                                                                      | It gets its own files, amendments or approvals. Then it becomes an aggregate or a context, by a new ADR. |
| A15 | The kind and the capacity are both optional, because a project often starts before they are known (B6). A contract with neither is no contract.                                                               | People must state the kind before they can design.                                                       |
| A16 | Tender: the project was won in a tender, usually from a government body. PPA: the power is sold directly to a business, without a tender. Captive: the plant supplies its own owners, group captive included. | A project comes about in a 4th way.                                                                      |
| A17 | The 3 kinds do not overlap. A tender, and often a group captive plant, also ends in a power purchase agreement. The kind says how the project came about, not which papers exist.                             | People ask to choose 2.                                                                                  |
| A18 | Nothing is calculated from the kind. It is information only.                                                                                                                                                  | A design rule or a limit depends on the kind.                                                            |
| A19 | The contracted capacity means the same for each kind: the AC power in the grid connection agreement.                                                                                                          | A captive plant has a target capacity but no grid connection.                                            |

## Agreed

Arun Patra agreed 3 diagrams on 22 Dec 2026, after reading each one on GitHub ([pull request 91](https://github.com/rensaar/solarlayout-groundmount/pull/91)): the Project model, the Project lifecycle and the Site lifecycle. The assumptions above stay assumptions.
