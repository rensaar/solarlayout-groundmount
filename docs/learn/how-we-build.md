# How we build

How a piece of the product goes from a domain expert's knowledge to working software, and who does what at each step. Read it before you take part in any slice of work, whether you model, build, design or review.

It was written from building Site, phase 5, in December 2026. Each step links to where that work can be seen.

## Contents

- [Why the order matters](#why-the-order-matters)
- [The path](#the-path)
- [Roles](#roles)
- [The stages and their gates](#the-stages-and-their-gates)
- [Rules that hold at every stage](#rules-that-hold-at-every-stage)
- [How we talk](#how-we-talk)
- [What a good implementation issue holds](#what-a-good-implementation-issue-holds)
- [What a good design brief holds](#what-a-good-design-brief-holds)

## Why the order matters

Each stage needs the one before it. A contract written before the model is agreed names things wrongly. A screen built before the contract decides rules that belong in the domain. Code written before the expert has seen real data in the model gets rewritten.

Skipping a stage does not save time. It moves the work to a later stage, where it costs more, and it hides the decision from the person who should make it.

## The path

```mermaid
flowchart TB
  input["1. Domain input"] --> interview["2. Interview"]
  interview --> model["3. Model, agreed"]
  model --> slice["4. Slice and<br/>implementation issue"]
  slice --> contract["5. Contract"]
  contract --> api["6. Domain and API"]
  slice --> brief["7. Design brief"]
  brief --> ds["8. Design system<br/>and library"]
  api --> canvas["9. Screen canvas"]
  ds --> canvas
  canvas --> ui["10. Screens"]
  ui --> verify["11. Verify and<br/>expert check"]
  api -- "questions" --> interview
  canvas -- "questions" --> interview
```

Questions found at any stage go back to the interview. They are answered by the domain expert and recorded, and the model changes first, before the code that needs it.

The design work (7 and 8) runs beside the backend (5 and 6), because a change to the design system and the 2 libraries (`@rensaar/ui` and `packages/ui`) takes longest. The screens wait for both.

## Roles

A role can be held by a person or by a Claude session. One person can hold more than 1 role, but each role's decisions stay its own.

| Role                           | Holds                                                                                   | Decides                                                                                                                     | Does not                                                          |
| ------------------------------ | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| **Domain expert** (Arun Patra) | The knowledge of the domain and the business                                            | What the domain is, what the product does, what is in a slice. The only one who agrees a model.                             | Write the model or the code                                       |
| **Design lead**                | DDD and the model's shape                                                               | How a question is put to the expert, which questions block a slice, whether a model or a pull request fits the agreed model | Decide domain facts, or edit the repository's code                |
| **Builder**                    | The repository: `docs/domain/`, ADRs, contracts, code                                   | How the model is built, and what it costs. Flags where the model and the code or an ADR clash.                              | Ask the expert domain questions directly, or mark anything Agreed |
| **Design system owner**        | The Rensaar Web Design System                                                           | How the product looks and behaves                                                                                           | Change the `@rensaar/ui` library                                  |
| **Library builder**            | `@rensaar/ui` in `rensaar-ui`, and `packages/ui` (`@solarlayout/ui`) in this repository | How a component is built from the design system                                                                             | Add product rules to a component                                  |

The design lead is the expert's main contact. The expert should not have to carry questions between people: they come to the design lead, who batches them with suggested answers.

## The stages and their gates

A stage ends at its gate. Nothing in the next stage starts until the gate is passed.

| #   | Stage                          | Output                                                                                      | Gate                                                                                          | Site example                                                              |
| --- | ------------------------------ | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| 1   | Domain input                   | Calls, notes, documents, sample files, recorded as numbered statements in `interview.md`    | Every input recorded in the source's own words                                                | [interview.md](../domain/site/interview.md), B1 to B28                    |
| 2   | Interview                      | Answers in the expert's words, assumptions with what would prove them wrong                 | No open question that blocks the slice (see [Rules](#rules-that-hold-at-every-stage), rule 3) | Batches 1 to 4, Q1 to Q50                                                 |
| 3   | Model                          | `glossary.md`, `model.md`, `lifecycle.md`, `sequences.md`, and ADRs for costly decisions    | The expert agrees each diagram in a pull request                                              | PR #22, ADRs 039 to 041                                                   |
| 4   | Slice and implementation issue | 1 GitHub issue: use cases, scope, acceptance criteria, decisions before building            | The builder confirms it can be built; the expert approves it                                  | [Issue #28](https://github.com/rensaar/solarlayout-groundmount/issues/28) |
| 5   | Contract                       | The OpenAPI file in `contracts/`, in the glossary's words                                   | The design lead checks every name against the glossary                                        | `contracts/site.yaml`                                                     |
| 6   | Domain and API                 | Code and tests, 1 pull request per part of the slice                                        | `make verify` passes; the design lead checks the code against the model and the issue         | PRs #29, #30, #31                                                         |
| 7   | Design brief                   | 1 issue in `rensaar-ui`: the need, the evidence, the constraints, the questions             | The design system owner can design from it alone                                              | [rensaar-ui#68](https://github.com/rensaar/rensaar-ui/issues/68)          |
| 8   | Design system and library      | A design system version, then components in `@rensaar/ui` or `packages/ui` (ADR 045)        | The design lead checks the design against the model's use cases, not only against the brief   | v3.30 to 3.35, rensaar-ui#69                                              |
| 9   | Screen canvas                  | The screens drawn from `packages/ui` and `@rensaar/ui`, and the contract's examples         | The expert and the design lead review it; any rule found on a screen moves to the domain      | Phase 5 canvas                                                            |
| 10  | Screens                        | The web app's screens                                                                       | `make verify`, both themes, 360, 768 and 1280 px, axe                                         | PR 4 of issue #28                                                         |
| 11  | Verify and expert check        | `docs/how-to/verify-phase-<n>.md` from a real run; the expert checks the slice on real data | The expert accepts the slice                                                                  | Q20                                                                       |

[Model a domain](model-a-domain.md) has the detail of stages 1 to 3.

## Rules that hold at every stage

1. **Model, then contract, then code, then screens.** A change to a rule changes `docs/domain/` first, in the same pull request as the code that needs it. A changed diagram goes back to `Status: Proposed`, and the expert agrees it again.

2. **1 interviewer, and every question comes with a suggested answer.** Say what would prove the answer wrong and which decision it unblocks. A concrete suggestion is faster to correct than an open question is to answer.

3. **Sort every open question:**
   - **Decide now:** it blocks the slice. The expert answers it.
   - **Default:** it can be reversed and a sensible answer exists. The expert approves a list of defaults at once.
   - **Park:** no part of the slice needs it. It is tagged with the phase that will.

   The goal is not "no open questions". It is no open question inside the slice being built.

4. **Use real data early.** The expert's 14 sample files raised 10 questions in 1 afternoon that no amount of asking had found: holes that cross an edge, 15,672 shapes in 1 file, points that are not corners. Ask for real files, records or examples at the start.

5. **Rules live in the domain only.** A screen shows what the API says; it works nothing out. When the UI library listed what stops a confirmation, its copy of the rule had already drifted from the model. The fix was a domain answer, readiness, that the screen only shows. Before asking a screen to show something, check that the API sends it. If it does not, ask for the contract change first.

6. **The glossary names everything:** classes, fields, API properties, catalog keys and the words on screen. "Obstacle kind" in the contract, where the glossary says "obstacle type", was caught before any screen was built on it. The app owns the words on screen ([ADR 044](../adr/044-the-app-owns-its-words.md)): a sentence changes in the app's catalog and is reviewed in its pull request. A design brief asks only how something looks or behaves.

7. **Check at real scale.** A response, a list or a map that works for 10 shapes may fail for 15,672. Size every list that grows with the customer's data.

8. **Every decision has a record.** An answer is a numbered statement in `interview.md`. A costly decision is an ADR. An agreement is a status line and a row in the Agreed table. Decisions made in a chat are copied into the repository the same day.

9. **What is not a requirement.** The public landing page is a mock. A whiteboard is a draft sketch. A suggestion from Claude is an assumption until the expert answers it. Requirements come only from `docs/domain/`, the ADRs, the architecture and GitHub issues.

10. **Never invent a domain fact.** A figure, a limit or a rule that nobody stated is an assumption, labelled with what would prove it wrong. Where the expert delegates a figure, as with the default setbacks, its source is written beside it.

## How we talk

**GitHub is the channel.** Questions, reviews and decisions go on the issue or pull request they are about, so the expert does not carry messages and everyone sees the record. A message names who it is from and to, the pull request or issue, and the commit it looked at.

Items in a review are numbered and labelled:

| Label                 | Means                                                |
| --------------------- | ---------------------------------------------------- |
| **MUST FIX**          | The pull request cannot merge until it is fixed      |
| **SUGGESTION**        | Worth doing; the author decides                      |
| **QUESTION**          | Needs an answer from the author                      |
| **PLEASE CHECK**      | The author made a choice the reviewer should confirm |
| **DECISION FOR ARUN** | Only the expert can decide it                        |

Every decision for the expert comes with a recommendation and its reason. Every answer is recorded in the expert's words, with the date.

## What a good implementation issue holds

[Issue #28](https://github.com/rensaar/solarlayout-groundmount/issues/28) is the example to copy.

- **Goal and exit check:** what the slice delivers, and how the expert will check it.
- **Sources:** the model's files and the ADRs. Where the issue and the model differ, the model wins.
- **Use cases:** 1 per command, each with its permission.
- **Scope:** what is in, and what is out with where each part went.
- **Decisions before building:** each with who decides it and whether it needs an ADR.
- **Acceptance criteria:** each rule as a test, at the level it belongs to (domain, application, adapter), with the statement it comes from.
- **API outline, storage, screens, test files, speed target, delivery as pull requests, verify steps, definition of done.**

## What a good design brief holds

[rensaar-ui#68](https://github.com/rensaar/rensaar-ui/issues/68) is the example to copy.

- **The need,** in the glossary's words, with links to the model.
- **The evidence:** measurements, not opinions. The brief measured the chart colours' contrast on 3 grounds.
- **What must be shown,** split into what this slice needs and what to leave room for later.
- **Constraints:** the renderer, tokens, scale, accessibility, sizes, the state with no data.
- **Questions** for the designer, and **done when.**

After the design comes back, the design lead checks it against the model's use cases, not only against the brief. The map design met its brief but missed 8 things a user must do in review: they were found by that check.
