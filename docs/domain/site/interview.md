# Site: domain interview record

This file records what the domain expert, Arun Patra, has said about Site, for [issue 17](https://github.com/rensaar/solarlayout-groundmount/issues/17). It holds answers, not conclusions: the model is in [model.md](model.md), and decisions go in ADRs.

**Nothing here is final.** Arun Patra said on 17 Dec 2026 that the inputs are not fixed and that not everything is known at the start. Each statement has 1 of 3 states:

- **Working:** the current best understanding from the domain expert. It can change.
- **Assumption:** suggested by Claude, not stated by the domain expert. It names what would prove it wrong.
- **Agreed:** accepted by the domain expert after discussion, with the date.

IDs are never reused: B for statements from an input, A for assumptions, Q for answers, O for open questions. Another context cites them with a prefix, such as "Site A1".

The statements in input 1 are all working.

## Input 1: the context map board, 17 Dec 2026

Source: the whiteboard [PV plant design, DDD context map](https://claude.ai/artifact/PLd32Lq7svhxMWyyqq9npm). Arun Patra confirmed on 17 Dec 2026 that all of it came from them. The board labels its Project, Contract and Site part "draft model, to validate".

| ID  | Statement                                                                                                                                                                          |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1  | Site is a supporting context. The core contexts are Plant Sizing, Array Layout, Shading Analysis, DC Electrical, AC/MV Collection, Cable Routing, Loss Chain, Design Validation.   |
| B2  | A Project is a named container. It holds the Site and the Contract, carries no capacity, and owns many Designs (Pre-Bid or Detail) that users compare side by side.                |
| B3  | The Contract holds the type, the tender and the contracted capacity.                                                                                                               |
| B4  | Site is a versioned aggregate. A change makes a new version of the same site.                                                                                                      |
| B5  | A design keeps the site version it was calculated on until the user moves it to a newer one.                                                                                       |
| B6  | A Plot is an entity: 1 closed boundary with its own area and perimeter. Plots may be disjoint and far apart.                                                                       |
| B7  | An Obstacle is an entity of any shape. Height 0 means surface; above 0 it casts a shadow. It carries rules, such as whether cables may cross and a setback by line voltage.        |
| B8  | Obstacle rules are value objects attached to the obstacle, so a new kind of rule does not change Obstacle.                                                                         |
| B9  | Contour is its own model, associated with the site.                                                                                                                                |
| B10 | The grid substation is its own model with a location. It drives the placement of the MCR.                                                                                          |
| B11 | Choosing the plots to build on belongs to the Plant of a design, not to the Site. 1 site can serve several designs.                                                                |
| B12 | Land files arrive with open boundaries, pins only, stacked lines, ribbon shapes and annotation mixed in. The import repairs, asks or rejects. Site holds only valid, closed plots. |
| B13 | Land and terrain arrive as KMZ, KML, DWG, DXF and DEM.                                                                                                                             |
| B14 | The site centroid drives pitch and tilt. Area, perimeter and plot count are derived once.                                                                                          |
| B15 | Pre-Bid and Detail Design use 1 model at 2 levels of detail. Pre-Bid takes land as input, and approximate is acceptable.                                                           |

## Input 2: business decision, 17 Dec 2026

Source: Arun Patra, passed on in writing by the DDD session on 17 Dec 2026. The wording is the DDD session's.

| ID  | Statement                                                    | State   |
| --- | ------------------------------------------------------------ | ------- |
| B16 | Pre-bid estimation use cases are deprioritized, not dropped. | Working |

What B16 changes:

- O19, whether pre-bid and detailed design stay 2 contexts, is parked.
- Pre-bid Estimation is no longer a candidate for the first consumer of Site (O14).
- Issue 17 suggests a thin slice that ends in a rough pre-bid result. That slice no longer fits, so O17 needs another one.
- The model must still not rule out pre-bid work.

## Where the input differs from the repository

Recorded for a decision, not resolved here.

| Topic                | Board                                                              | Repository                                                                       |
| -------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Contracted capacity  | On the Contract                                                    | On the Project (ADR 030, already built)                                          |
| Pre-bid and detailed | 1 model at 2 levels of detail                                      | 2 separate contexts (ADR 016)                                                    |
| Rules in the browser | Domain shared through Kotlin Multiplatform                         | Business rules in the backend only                                               |
| Elevation            | Contour, a model associated with the site                          | Terrain, its own context                                                         |
| Words                | Plot, obstacle                                                     | Parcel, obstruction                                                              |
| Import formats       | Also DWG                                                           | KML, KMZ, DXF                                                                    |
| Transmission line    | The setback by line voltage, which now belongs to the design (Q1b) | A right-of-way buffer held on the obstruction                                    |
| Draft                | Not mentioned                                                      | `SiteImport` (`simp_`): a draft that the user reviews and confirms into the Site |
| Time zone            | Not mentioned                                                      | A site carries its time zone                                                     |

## Not covered by the board

- Whether 1 project always has exactly 1 site.
- Source, accuracy and survey date of the land data.
- Coordinate system of the source, precision, and where areas are measured.
- Wind and BESS.
- Who sees the location of a confidential site.
- The thin slice, and who validates the model.

The board also says 2 things about contour and the grid substation: the context map lists them inside the versioned Site, and the detail shows them as separate models. Batch 1 asks which is right.

## Batch 1: what belongs to a Site

Suggested answers, 17 Dec 2026. All are assumptions until the domain expert accepts them.

| ID  | Assumption                                                                                                                                                                                                                               | What would prove it wrong                                                                      |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| A1  | Contour and grid substation sit beside the Site, each with its own versions. A Site version covers plots and obstacles only. A design records which version of each it used.                                                             | Contour and boundary always arrive together, from 1 survey, and are never replaced separately. |
| A2  | An obstacle holds facts, such as its type, shape, height and line voltage. The setback distance is chosen in the design, with a minimum where a regulation sets one. Buildable area is therefore worked out per design. This changes B7. | Setbacks are the same for every design on a site, and nobody varies them.                      |
| A3  | Plant Sizing compares the capacity with the land as a check. A shortfall is reported and does not stop the work.                                                                                                                         | Engineers stop, or change the land, before they size a plant that does not fit.                |
| A4  | A Site has its own identity and does not depend on a project for it. The first release still allows 1 site per project, as a rule that can be relaxed.                                                                                   | The same land is never used twice, and candidate sites are never compared.                     |

### Answers

| ID  | Date        | Answer from the domain expert                                                                                                                                                                                                                            | State   |
| --- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Q1  | 17 Dec 2026 | 2 engineers do not design on the same land. A setback is variable and the user can choose it, but the system always has defaults. Some obstacle types, such as transmission lines, have specific rules. Users usually override setbacks as they see fit. | Working |
| Q1b | 17 Dec 2026 | Asked whether a setback belongs to the design, as drawn, or to the site: "Yes, the design".                                                                                                                                                              | Agreed  |
| Q2  | 17 Dec 2026 | Asked whether a new contour survey alone makes a new site version: "No, keep separate".                                                                                                                                                                  | Working |

What Q1 and Q1b change:

- A2 is confirmed, except for its minimum, which is withdrawn because users override as they see fit. The part of B7 that puts a setback on the obstacle is replaced.
- A setback is not part of Site. It is recorded as a requirement on the context that will own designs (O1).
- 3 assumptions follow. They concern that context, not Site:

| ID  | Assumption                                                                                     | What would prove it wrong                                   |
| --- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| A5  | An override below a rule's distance is allowed and shown as a warning.                         | Some distances must block the design.                       |
| A6  | The setback from a plot boundary works the same way as the setback from an obstacle.           | The boundary setback is fixed, or is set once for the site. |
| A7  | A design keeps the distance it used, so a later change to the default rules does not alter it. | Existing designs must follow a changed rule at once.        |

What Q2 changes:

- The contour half of A1 is confirmed: contour has its own versions, as B9 says. The board's context map, which lists contour inside the versioned Site, is replaced on this point.
- Still an assumption in A1: a design records the contour version it used, as it does the site version (B5).
- The grid substation half of A1 is not answered (O3).
- A3 is about Plant Sizing, not Site. It moves to the questions outside Site (O23).
- 2 questions follow: which context owns contour (O2), and what happens when a boundary change leaves land that the contour does not cover (O6).

### The diagram discussed for Q1

This is the record of the discussion, not the Site model. Q1b agrees 2 points: a setback belongs to the design, and an override changes that design only. The inside of Design is for its own context to model (O1). The Site model is in [model.md](model.md).

Status: Proposed (record of the Q1 discussion)

```mermaid
classDiagram
  direction TB
  namespace SiteContext {
    class Site {
      <<aggregate root>>
      SiteId id
      version
    }
    class Obstacle {
      <<entity>>
      ObstacleId id
      ObstacleType type
      shape
      height
    }
    class ObstacleType {
      <<value object>>
      kind
      lineVoltage [0..1]
    }
  }
  namespace DesignContext {
    class Design {
      <<aggregate root>>
      DesignId id
      pinned site version
      overrideSetback(obstacle, distance)
      restoreDefault(obstacle)
    }
    class Setback {
      <<value object>>
      ObstacleId obstacle
      distance in m
      source: default or user
    }
    class SetbackRules {
      <<domain policy>>
      defaultFor(type) distance
    }
  }
  Site "1" *-- "0..*" Obstacle : contains
  Obstacle --> "1" ObstacleType : is of
  Design "1" *-- "1 per obstacle" Setback : applies
  Design ..> Site : uses 1 version
  Design ..> SetbackRules : asks for defaults
  SetbackRules ..> ObstacleType : reads
```

| Rule                                                                                    | Comes from                                      |
| --------------------------------------------------------------------------------------- | ----------------------------------------------- |
| A setback belongs to the design, and an override changes that design only.              | Domain expert (Q1b)                             |
| The system always has a default setback.                                                | Domain expert (Q1)                              |
| The default depends on the obstacle's type, and for a transmission line on its voltage. | Domain expert (Q1, B7)                          |
| The user can override a setback as they see fit.                                        | Domain expert (Q1)                              |
| Every obstacle in a design has exactly 1 setback.                                       | Proposed, from "the system always has defaults" |
| The design keeps the distance it used.                                                  | Proposed (A7)                                   |
| An override below the rule's distance is allowed, with a warning.                       | Proposed (A5)                                   |

## Batch 2: what phase 5 needs

The questions are sorted around the first build slice, phase 5 "Site and site import", as the DDD session proposed on 17 Dec 2026. Arun Patra has not answered any of them yet.

The defaults below are suggested as a list to accept together. All are assumptions until the domain expert accepts them.

| ID  | Assumption                                                                                                                       | What would prove it wrong                                                      |
| --- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| A8  | A change to plots or obstacles makes a new site version (O5). 1 confirmed draft makes 1 version, however many shapes it changes. | Users need a version per edit, or want to change a site without a new version. |
| A9  | A plot or obstacle that does not change keeps its ID in the next version (O7).                                                   | Nothing in a design refers to a plot or an obstacle.                           |
| A10 | A site version keeps the source file's name, its upload date and who uploaded it. Accuracy and survey date are optional (O12).   | A design must not start without a stated accuracy.                             |
| A11 | Everyone who may view a tenant's projects may see the site's location. The map provider receives tile requests only (O15).       | Some sites must be hidden from colleagues, or from the map provider.           |
| A12 | A site is archived with its project, and its versions are kept (O18).                                                            | Land data must be deleted at the end of a bid.                                 |
| A13 | A site's time zone is worked out from its centroid (O25).                                                                        | Users must choose it, or 1 site crosses 2 time zones.                          |

## Open questions

Arun Patra owns every question here. "When" says what the question is sorted as: decide now or default (both in batch 2), or parked until the phase that needs it.

| ID  | Question                                                                                                                                                                                                                            | Why it matters                                                                | When                                              |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------- |
| O14 | Which design context consumes Site first: (a) Detailed Design, in phase 7 without Pre-bid, or (b) Layout, which changes the plan? Terrain, in phase 6, uses Site earlier, but only for elevation.                                   | Tests every boundary of the model                                             | Decide now                                        |
| O17 | What is the thin slice, now that pre-bid is deprioritized (B16), and which layout engineer and projects validate the model?                                                                                                         | Decides what "ready to implement" means                                       | Decide now                                        |
| O4  | Does a site have its own identity, and can a project have more than 1 (A4)?                                                                                                                                                         | The architecture says exactly 1; ADR 030 says 2 bids may be for the same site | Decide now                                        |
| O8  | Can a site exist with no plot? Where do the plant boundary and the table area live?                                                                                                                                                 | The smallest valid site                                                       | Decide now                                        |
| O9  | Which obstacle facts belong to Site, and which are design choices, such as whether cables may cross?                                                                                                                                | Completes the obstacle (B7, B8)                                               | Decide now                                        |
| O24 | Is the right-of-way of a transmission line a fact about the land, held on the obstacle, or is it the default setback?                                                                                                               | The architecture holds it on the obstruction; Q1b puts setbacks in the design | Decide now, with O9                               |
| O10 | Which formats are in the first release, and is each defect repaired, asked about or rejected?                                                                                                                                       | The import flow (B12, B13)                                                    | Decide now                                        |
| O11 | Which coordinate system and precision are kept, where are areas measured, and are derived values, such as area and perimeter, stored (B14)?                                                                                         | Expensive to reverse                                                          | Decide now                                        |
| O13 | Plot or parcel, obstacle or obstruction, contour or terrain?                                                                                                                                                                        | The names in the code                                                         | Decide now                                        |
| O22 | Does an obstacle belong to the site, not to a plot? Proposed: yes, because 1 transmission line or canal can cross several plots.                                                                                                    | The boundary between plot and obstacle                                        | Decide now, with O9                               |
| O5  | What makes a new site version?                                                                                                                                                                                                      | When a design is out of date                                                  | Default (A8)                                      |
| O7  | Does a plot or an obstacle keep its identity from 1 site version to the next?                                                                                                                                                       | A design's overrides and plot choice refer to them                            | Default (A9)                                      |
| O12 | Which source, accuracy and survey date does a site record?                                                                                                                                                                          | Shows what a wrong layout was based on                                        | Default (A10)                                     |
| O15 | Who may see a confidential site's location, and what may the imagery provider learn?                                                                                                                                                | Access and the map                                                            | Default (A11)                                     |
| O18 | What happens to a site when its project is archived or deleted?                                                                                                                                                                     | ADR 030 leaves that rule to phase 5                                           | Default (A12)                                     |
| O25 | Does a site carry its time zone, worked out from its location?                                                                                                                                                                      | The architecture says so; no statement here does                              | Default (A13)                                     |
| O2  | Does contour belong to the Site context or to Terrain?                                                                                                                                                                              | Who imports a survey, and the context map                                     | Parked: phase 6, Terrain                          |
| O6  | What happens when a boundary change leaves land that the contour does not cover?                                                                                                                                                    | Follows from Q2                                                               | Parked: phase 6, Terrain                          |
| O3  | Is the grid substation a separate model with its own versions (A1)?                                                                                                                                                                 | What a site version covers                                                    | Parked: no phase yet                              |
| O1  | Requirement on the future Design or Layout context: a setback belongs to the design; an override changes that design only; defaults come from rules per obstacle type. Which context takes it, and who maintains the default rules? | Site must supply each obstacle's type and, for a line, its voltage            | Parked: phase 7, the design contexts              |
| O16 | What must the model not rule out for wind and BESS?                                                                                                                                                                                 | The platform is meant to grow into both                                       | Last, as 1 check                                  |
| O19 | Do pre-bid and detailed design stay 2 contexts (ADR 016, B15)?                                                                                                                                                                      | Not a Site decision                                                           | Parked: pre-bid deprioritized (B16). Outside Site |
| O20 | Is contracted capacity on the Project or the Contract (ADR 030, B3)?                                                                                                                                                                | Not a Site decision                                                           | Outside Site                                      |
| O21 | Do rules run in the backend only, or also in the browser through Kotlin Multiplatform?                                                                                                                                              | Not a Site decision                                                           | Outside Site                                      |
| O23 | Does Plant Sizing report a land shortfall without stopping the work (A3)?                                                                                                                                                           | Not a Site decision                                                           | Outside Site                                      |

## Agreed

| Date        | What was agreed                                                                                                                                                                 | By         |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| 17 Dec 2026 | Q1b: a setback belongs to the design, not to the site, and an override changes that design only. [Pull request 22](https://github.com/rensaar/solarlayout-groundmount/pull/22). | Arun Patra |
