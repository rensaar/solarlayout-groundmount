# [Context name]: domain interview record

This file records what the domain expert, [name], has said about [context], for [issue NN](https://github.com/rensaar/solarlayout-groundmount/issues/NN). It holds answers, not conclusions: the model and the decisions come after, in [model.md](model.md) and in ADRs.

Each statement has 1 of 3 states:

- **Working:** the current best understanding from the domain expert. It can change.
- **Assumption:** suggested by Claude or an engineer, not stated by the domain expert. It names what would prove it wrong.
- **Agreed:** accepted by the domain expert after discussion, with the date.

IDs are per context and never reused: B for statements from an input (a board, a document, a call), A for assumptions, Q for questions asked and answered, O for open questions. Another context cites them with a prefix, such as "Site A1".

<!-- Ask in small batches, grouped by theme. Each question says why it matters and which
     decision it unblocks. Record answers in the domain expert's words, then say what
     each answer changes. Do not edit an answered statement: add a new one that replaces it. -->

## Input 1: [source], [date]

Source: [what it is and where it lives]. [Who confirmed it, and when.]

| ID  | Statement              | State   |
| --- | ---------------------- | ------- |
| B1  | [What the source says] | Working |

## Where the input differs from the repository

Recorded for a decision, not resolved here.

| Topic   | Input          | Repository                     |
| ------- | -------------- | ------------------------------ |
| [Topic] | [What it says] | [What the code or an ADR says] |

## Batch 1: [theme]

Suggested answers, [date]. All are assumptions until the domain expert accepts them.

| ID  | Assumption       | What would prove it wrong |
| --- | ---------------- | ------------------------- |
| A1  | [The assumption] | [The fact that breaks it] |

### Answers

| ID  | Date   | Answer from the domain expert | State   |
| --- | ------ | ----------------------------- | ------- |
| Q1  | [date] | [Their words]                 | Working |

What Q1 changes:

- [A1 is confirmed, changed or withdrawn, and why.]

## Agreed

| Date   | What was agreed                                      | By     |
| ------ | ---------------------------------------------------- | ------ |
| [date] | [model.md, "Aggregate X", at commit or pull request] | [name] |
