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

## Input 2: the project as built

Source: [ADR 030](../../adr/030-project-in-the-first-release.md) and `backend/contexts/project`, phase 3. The 2 platform engineers decided these, and the ADR is accepted. They are recorded here so that the model is complete.

| ID  | Statement                                                                                                                                            |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| B6  | A project has a name. Its description, notes and contracted capacity (AC) are optional, because a project often starts before its capacity is known. |
| B7  | 2 projects may have the same name.                                                                                                                   |

## Where the inputs differ from the repository

Recorded for a decision, not resolved here.

| Topic            | Input                                    | Repository                                                                                                                                                                                                   |
| ---------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| An archived site | An archived project can be restored (B2) | Site's [lifecycle](../site/lifecycle.md#site) ends at Archived, with no way back (O2)                                                                                                                        |
| Archiving a site | Only the project changes state (A4)      | [ADR 040](../../adr/040-site-has-its-own-identity.md) and Site A12: a site is archived with its project. The result for people is the same; the difference is that the site records no state of its own (O2) |
| Capacity         | Site B2: a project carries no capacity   | A project has a contracted capacity (ADR 030). Issue 89 does not change it.                                                                                                                                  |

## Batch 1: archive, restore and delete

Suggested answers, 22 Dec 2026. A2 to A8 are the DDD session's design, from issue 89. A1 and A9 to A13 were added while drafting this model. All are assumptions until the domain expert accepts them.

| ID  | Assumption                                                                                                                                                 | What would prove it wrong                                                                                        |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| A1  | Project is a supporting context.                                                                                                                           | Customers choose the product for how it manages projects.                                                        |
| A2  | Active, archived and deleted are states of the project itself, changed by archiving, restoring and deleting.                                               | A project must be in 2 of these states at once, or needs a further one, such as on hold.                         |
| A3  | Who did it, and when, goes to the audit record that already exists. The project does not keep a second history.                                            | People must see that history on the project's own page.                                                          |
| A4  | Only the project changes state. Its site, its imports and later its designs follow it, and are not marked 1 by 1.                                          | Someone needs to archive a site or a design while its project stays active.                                      |
| A5  | An archived project is read only until it is restored, a change in progress on its site included. The change waits and can be continued after the restore. | People need to finish a change, or correct a detail, without restoring the project.                              |
| A6  | A deleted project answers "not found" to its users, like one that never existed.                                                                           | People who follow an old link must learn that the project was deleted.                                           |
| A7  | Archiving, restoring and deleting each have a permission of their own.                                                                                     | The 3 are always given and taken away together.                                                                  |
| A8  | The question before deleting says that people can no longer open the project and cannot restore it themselves. It does not say that data is erased.        | Customers must be told in the product that the record is kept.                                                   |
| A9  | A project can be archived at any time, with a change in progress or without a site.                                                                        | Archiving with an open change loses work, or people expect to be stopped.                                        |
| A10 | The date of the last change means the details. Archiving and restoring do not move it. An archived project also shows the date when it was archived.       | People sort or search by the last activity of any kind.                                                          |
| A11 | A restored project returns as it was: same ID, details, site, revisions and change in progress.                                                            | Something must be checked or renewed on return, such as a name that is now taken. Names need not be unique (B7). |
| A12 | An archived project can be archived again after a restore, as often as needed.                                                                             | A customer wants archiving to be a final step.                                                                   |
| A13 | A design that is read by its own link follows its project: readable while the project is archived, not found once it is deleted.                           | An issued design must stay readable to the customer after its project is deleted. Checked again in phase 7.      |

## Agreed

Nothing yet.
