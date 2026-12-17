# Site

- **State:** In interview
- **Subdomain:** Supporting (proposed, B1), because the design work is where the product wins. Site must be correct for it, and need not be rich.
- **Domain expert:** Arun Patra
- **Issue:** [Issue 17](https://github.com/rensaar/solarlayout-groundmount/issues/17)
- **Code:** none yet. Phase 5 waits for this model.

## Summary

Site records the land available to a project: its plots and the obstacles on them. A land file becomes a draft that the user reviews and confirms, so a site holds only valid, closed plots. Shapes that the user does not mark are left out. Each confirmed change makes the next site revision, and a design pins 1 revision. A plot's ID means the land, so a corrected plot keeps its ID. Site gives default setbacks and a preview of the buildable area; overrides, crossings and the choice of plots belong to a design. Phase 5 imports KML and KMZ.

## Files

| File                         | Holds                                                                                                |
| ---------------------------- | ---------------------------------------------------------------------------------------------------- |
| [interview.md](interview.md) | What the domain expert said: statements, assumptions, answers, open questions                        |
| [glossary.md](glossary.md)   | The ubiquitous language                                                                              |
| [model.md](model.md)         | The site, the site import, default setbacks, and what a design pins                                  |
| [lifecycle.md](lifecycle.md) | How a site import and a site change state                                                            |
| [sequences.md](sequences.md) | Importing a KMZ, importing again while a design uses the site, and changing a voltage without a file |

## Decisions

No Site ADR is written yet. 3 are expected, from 039, once the model is agreed: revisions and pinning, with the 1 exception to 1 aggregate per transaction; the site's identity relative to its project; and how geometry and areas are stored.

2 plan decisions came out of this interview: [ADR 037](../../adr/037-detailed-design-before-pre-bid-estimation.md), Detailed Design before Pre-bid Estimation, and [ADR 038](../../adr/038-site-import-takes-kml-and-kmz-first.md), KML and KMZ first.

## Relationships

The shared [context map](../context-map.md) changes when these are agreed.

| Context         | Relationship                                                        | Source           |
| --------------- | ------------------------------------------------------------------- | ---------------- |
| Project         | A site holds its project's ID. A project has 0 or 1 site.           | Q6               |
| Detailed Design | Pins a site revision, from phase 7. The first design consumer.      | B5, Q3           |
| Terrain         | Depends on Site, per the architecture. Whether it owns contour: O2. | Architecture, Q2 |

## Open questions

They are in [interview.md](interview.md#open-questions), with their owner and when each is needed.
