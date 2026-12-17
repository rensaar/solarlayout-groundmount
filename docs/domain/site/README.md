# Site

- **State:** In interview
- **Subdomain:** Supporting (proposed, B1), because the design contexts, such as Array Layout and Plant Sizing, are where the product wins. Site must be correct for them, and need not be rich.
- **Domain expert:** Arun Patra
- **Issue:** [Issue 17](https://github.com/rensaar/solarlayout-groundmount/issues/17)
- **Code:** none yet. Phase 5 waits for this model.

## Summary

Site records the land available to a project: its plots and the obstacles on them. Land files are cleaned before they enter, so a site holds only valid, closed plots. A change makes a new version of the site, and a design keeps the version it was calculated with. Site does not hold setbacks or the choice of plots to build on; those belong to a design.

## Files

| File                         | Holds                                                                         |
| ---------------------------- | ----------------------------------------------------------------------------- |
| [interview.md](interview.md) | What the domain expert said: statements, assumptions, answers, open questions |
| [glossary.md](glossary.md)   | The ubiquitous language                                                       |
| [model.md](model.md)         | The Site aggregate and its invariants                                         |
| `lifecycle.md`               | Not written yet. Follows batch 2, on versions.                                |
| `sequences.md`               | Not written yet. Follows batch 5, on import.                                  |

## Decisions

No ADR is written yet. 3 are expected: versioning and pinning, the site's identity relative to its project, and how geometry and areas are stored.

## Relationships

The shared [context map](../context-map.md) changes when these are agreed.

| Context                       | Relationship                                                        | Source                          |
| ----------------------------- | ------------------------------------------------------------------- | ------------------------------- |
| Project                       | 1 site per project, by ID                                           | Architecture. Questioned by O4. |
| The context that owns designs | Pins a site version                                                 | B5. Which context it is: O14.   |
| Terrain                       | Depends on Site, per the architecture. Whether it owns contour: O2. | Architecture, Q2                |

## Open questions

They are in [interview.md](interview.md#open-questions), each with its owner and the batch that asks it.
