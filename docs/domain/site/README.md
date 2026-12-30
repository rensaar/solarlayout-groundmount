# Site

- **State:** Agreed, 17 Dec 2026, Arun Patra. The Site and Site import diagrams, with `ObstacleFacts`, `Change` and `SplitPlot` drawn, were agreed again on 18 Dec 2026 in [pull request 50](https://github.com/rensaar/solarlayout-groundmount/pull/50). The 4 diagrams that changed for Q38 to Q44 were agreed again in [pull request 29](https://github.com/rensaar/solarlayout-groundmount/pull/29). The Site import diagram, where "use" became "mark", was agreed again on 18 Dec 2026 in [pull request 30](https://github.com/rensaar/solarlayout-groundmount/pull/30). The Site import diagram in [lifecycle.md](lifecycle.md#site-import), which now says that a draft starts only when the project has no other open draft, was agreed again on 19 Dec 2026 in [pull request 62](https://github.com/rensaar/solarlayout-groundmount/pull/62). The Site diagram, which now shows the derived area or length of an obstacle, was agreed again on 19 Dec 2026 in the review of [pull request 73](https://github.com/rensaar/solarlayout-groundmount/pull/73). The Site import diagrams in [model.md](model.md#site-import) and [lifecycle.md](lifecycle.md#site-import), and the first flow in [sequences.md](sequences.md#import-a-kmz-and-create-the-site), were agreed again on 20 Dec 2026 in [pull request 79](https://github.com/rensaar/solarlayout-groundmount/pull/79), after Arun Patra tested the work by hand. They now show the suggested outlines (Q68 to Q76), and the model shows the defect state undone (Q66, [issue 78](https://github.com/rensaar/solarlayout-groundmount/issues/78)). The Site import diagrams changed for the review as steps ([issue 81](https://github.com/rensaar/solarlayout-groundmount/issues/81)), with Undo and Redo (Q78). Both in [model.md](model.md#site-import), the one in [lifecycle.md](lifecycle.md#site-import) and the first 2 flows in [sequences.md](sequences.md) were agreed again on 20 Dec 2026 in [pull request 84](https://github.com/rensaar/solarlayout-groundmount/pull/84). The Site and Site import diagrams and the diagram of what the user did, changed for heights and auto mode, were agreed again on 20 Dec 2026 in [pull request 85](https://github.com/rensaar/solarlayout-groundmount/pull/85). The Site diagram in [lifecycle.md](lifecycle.md#site), where a site follows its project (A76), was agreed again on 22 Dec 2026 in [pull request 91](https://github.com/rensaar/solarlayout-groundmount/pull/91). The Site and Site import diagrams in [model.md](model.md) and [lifecycle.md](lifecycle.md), and the flow "Import again while a design uses the site" in [sequences.md](sequences.md), were agreed again on 22 Dec 2026 in [pull request 97](https://github.com/rensaar/solarlayout-groundmount/pull/97), for removing a site, for obstacles added by hand and for the canopy of a tree ([issue 90](https://github.com/rensaar/solarlayout-groundmount/issues/90), [issue 83](https://github.com/rensaar/solarlayout-groundmount/issues/83)). The 2 new flows there were agreed with them. Arun Patra accepted these 7 diagrams and left the detailed review to the DDD session (Q96). The Site import diagrams, the diagram of what the user did, and the flow "Import again while a design uses the site" changed for the matches that the import takes (Q100). They, and the flow "Import a KMZ and create the site", were agreed again on 23 Dec 2026 (Q101) in [pull request 147](https://github.com/rensaar/solarlayout-groundmount/pull/147).
- **Agreed again, 29 Dec 2026, in [pull request 180](https://github.com/rensaar/solarlayout-groundmount/pull/180):** the Site diagram, the Site import diagram, and the setbacks and the preview in model.md, with a setback on each plot and obstacle (Q103 to Q109, [issue 178](https://github.com/rensaar/solarlayout-groundmount/issues/178)).
- **Agreed again, 29 Dec 2026, in [pull request 188](https://github.com/rensaar/solarlayout-groundmount/pull/188):** the Site import diagrams in [model.md](model.md#site-import) and [lifecycle.md](lifecycle.md#site-import), the first 2 flows in [sequences.md](sequences.md), and the new flow [Solve plots that overlap in a saved site](sequences.md#solve-plots-that-overlap-in-a-saved-site). Plots of a site must not overlap (Q112, Q113, [issue 183](https://github.com/rensaar/solarlayout-groundmount/issues/183)). The product still allows it until that issue is built.
- **Agreed again, 30 Dec 2026, in [pull request 201](https://github.com/rensaar/solarlayout-groundmount/pull/201):** the Site import diagram in model.md and the 2 import flows in sequences.md, with the limit on land (Q118, [issue 115](https://github.com/rensaar/solarlayout-groundmount/issues/115)).
- **Proposed, 30 Dec 2026, in [pull request 188](https://github.com/rensaar/solarlayout-groundmount/pull/188):** the Site import diagram in model.md and the flow "Solve plots that overlap in a saved site", with the possible answers for 2 plots that overlap (Q122, Q123, [issue 183](https://github.com/rensaar/solarlayout-groundmount/issues/183)).
- **Subdomain:** Supporting (B1), because the design work is where the product wins. Site must be correct for it, and need not be rich.
- **Domain expert:** Arun Patra
- **Issues:** [Issue 17](https://github.com/rensaar/solarlayout-groundmount/issues/17) for the model, [issue 28](https://github.com/rensaar/solarlayout-groundmount/issues/28) for building it in phase 5
- **Code:** `backend/contexts/site`. Importing a KML or KMZ file, importing again, editing without a file, removing a site, the preview and their screens are built.

## Summary

Site records the land available to a project: its plots and the obstacles on them. A land file becomes a draft that the user reviews and confirms, so a site holds only valid, closed plots that do not overlap. The import suggests the outlines that may be the site boundary, and the user accepts them as plots. When a corrected file comes, the import takes them itself, with each clear match, and the user checks the result. Shapes that the user does not mark are left out. Each confirmed change makes the next site revision, and a design pins 1 revision. A plot's ID means the land, so a corrected plot keeps its ID. The user can also add obstacles by hand and remove them, without a file, and can remove the whole site. A tree has a height and a canopy, because a design later works out its shadow. Each plot and obstacle has a setback: the default, or one that the user gives, for all plots at once or for 1 of them. Every design starts with it. Site also gives a preview of the buildable area; what 1 design changes, crossings and the choice of plots belong to a design. Phase 5 imports KML and KMZ.

## Files

| File                         | Holds                                                                                                                                                                                                           |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [interview.md](interview.md) | What the domain expert said: statements, assumptions, answers, open questions                                                                                                                                   |
| [glossary.md](glossary.md)   | The ubiquitous language                                                                                                                                                                                         |
| [model.md](model.md)         | The site, the site import, default setbacks, and what a design pins                                                                                                                                             |
| [lifecycle.md](lifecycle.md) | How a site import and a site change state                                                                                                                                                                       |
| [sequences.md](sequences.md) | Importing a KMZ, importing again while a design uses the site, changing a voltage without a file, adding and removing obstacles without a file, solving plots that overlap in a saved site, and removing a site |

## Decisions

| ADR                                                                      | Decides                                                                                                                            |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| [039](../../adr/039-immutable-site-revisions-pinned-by-designs.md)       | Immutable site revisions, pinned by designs, with stable plot and obstacle IDs, and the 1 exception to 1 aggregate per transaction |
| [040](../../adr/040-site-has-its-own-identity.md)                        | A site has its own ID, and a project has at most 1 site                                                                            |
| [043](../../adr/043-one-change-in-progress-per-project.md)               | A project has at most 1 change in progress, in Site and in each context with a draft                                               |
| [046](../../adr/046-archive-then-delete-a-project.md)                    | A site records no state for archiving, and follows its project. Amends 040.                                                        |
| [049](../../adr/049-a-site-can-be-removed.md)                            | A site can be removed, and its record is kept. Amends 039, 040 and 043.                                                            |
| [053](../../adr/053-the-import-takes-clear-matches.md)                   | The import takes each clear match, and the user can change it. Amends 039.                                                         |
| [041](../../adr/041-site-geometry-in-wgs84-measured-on-a-local-plane.md) | How shapes are stored and measured                                                                                                 |
| [037](../../adr/037-detailed-design-before-pre-bid-estimation.md)        | Detailed Design before Pre-bid Estimation                                                                                          |
| [038](../../adr/038-site-import-takes-kml-and-kmz-first.md)              | KML and KMZ first                                                                                                                  |

## Relationships

They are also in the shared [context map](../context-map.md).

| Context         | Relationship                                                                  | Source           |
| --------------- | ----------------------------------------------------------------------------- | ---------------- |
| Project         | A site holds its project's ID. A project has 0 or 1 site that is not removed. | Q6, Q86          |
| Detailed Design | Pins a site revision, from phase 7. The first design consumer.                | B5, Q3           |
| Terrain         | Depends on Site, per the architecture. Whether it owns contour: O2.           | Architecture, Q2 |

## The questions of issue 17

| Question                                             | Answer                                                                                                            |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| 1. Who is the first consumer, and what does it take? | Detailed Design (Q3). It takes 1 pinned revision: [what a design pins](model.md#what-a-design-pins).              |
| 2. Is Site where the product wins?                   | No, it is a supporting context (B1).                                                                              |
| 3. What is expensive to reverse?                     | ADRs 039, 040 and 041.                                                                                            |
| 4. How accurate must it be?                          | The source of each revision is recorded, with optional accuracy and survey date. No rule depends on it (Q7, A10). |
| 5. Will wind and BESS share it?                      | Open: O16, owned by Arun Patra.                                                                                   |
| 6. Who sees the location?                            | Everyone who may view the tenant's projects. The map provider receives tile requests only (A11, Q13).             |
| 7. Can a thin slice teach us?                        | Yes: import, review, confirm, and show the plots, obstacles and preview (Q5). Phase 5 is that slice.              |
| 8. Who can say the model is wrong?                   | Arun Patra checks the slice on the sample files (Q20).                                                            |

Issue 17 also asks for 3 documents that are not written: the business context of who handles sites, a list of use cases with their requirements, and the wind and BESS analysis (O16). They are in [issue 26](https://github.com/rensaar/solarlayout-groundmount/issues/26). The sequence diagram of a layout run using a site is drawn with Detailed Design, in phase 7 (Q4).

## Open questions

They are in [interview.md](interview.md#open-questions), with their owner and when each is needed.
