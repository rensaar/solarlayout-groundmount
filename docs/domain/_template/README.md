# [Context name]

<!-- Copy this folder to docs/domain/<context>/ (lower case, hyphens: site, equipment-catalog).
     Replace every [bracketed] part, delete these comments, and add the context's row to
     docs/domain/README.md. The process is docs/how-to/model-a-domain.md. -->

- **State:** [In interview | Proposed | Agreed | Built]
- **Subdomain:** [Core | Supporting | Generic], because [1 sentence: is this where the product wins?]
- **Domain expert:** [name]
- **Issue:** [link to the issue that started the modelling]
- **Code:** [`backend/contexts/<context>`, or "none yet"]

## Summary

[1 paragraph in the ubiquitous language: what this context is responsible for, what it is not responsible for, and who uses what it produces.]

## Files

| File                         | Holds                                                         |
| ---------------------------- | ------------------------------------------------------------- |
| [interview.md](interview.md) | What the domain expert said: statements, assumptions, answers |
| [glossary.md](glossary.md)   | The ubiquitous language                                       |
| [model.md](model.md)         | Aggregates, entities, value objects and their invariants      |
| [lifecycle.md](lifecycle.md) | How each aggregate's state changes                            |
| [sequences.md](sequences.md) | The key flows                                                 |

## Decisions

| ADR   | Decision                  | State                |
| ----- | ------------------------- | -------------------- |
| [NNN] | [The decision, in 1 line] | [Proposed, Accepted] |

## Relationships

[Which contexts this one depends on and which depend on it, and the pattern for each. The picture is in the shared [context map](../context-map.md); keep the 2 in step.]

## Open questions

| ID  | Question     | Why it matters             | Who can answer |
| --- | ------------ | -------------------------- | -------------- |
| O1  | [A question] | [The decision it unblocks] | [A name]       |
