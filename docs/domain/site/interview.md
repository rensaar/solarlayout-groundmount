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

The questions are sorted around the first build slice, phase 5 "Site and site import", as the DDD session proposed on 17 Dec 2026. The answers follow the defaults.

The defaults below are suggested as a list to accept together. All are assumptions until the domain expert accepts them.

| ID  | Assumption                                                                                                                       | What would prove it wrong                                                      |
| --- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| A8  | A change to plots or obstacles makes a new site version (O5). 1 confirmed draft makes 1 version, however many shapes it changes. | Users need a version per edit, or want to change a site without a new version. |
| A9  | A plot or obstacle that does not change keeps its ID in the next version (O7).                                                   | Nothing in a design refers to a plot or an obstacle.                           |
| A10 | A site version keeps the source file's name, its upload date and who uploaded it. Accuracy and survey date are optional (O12).   | A design must not start without a stated accuracy.                             |
| A11 | Everyone who may view a tenant's projects may see the site's location. The map provider receives tile requests only (O15).       | Some sites must be hidden from colleagues, or from the map provider.           |
| A12 | A site is archived with its project, and its versions are kept (O18).                                                            | Land data must be deleted at the end of a bid.                                 |
| A13 | A site's time zone is worked out from its centroid (O25).                                                                        | Users must choose it, or 1 site crosses 2 time zones.                          |

### Answers to batch 2

Arun Patra answered on 17 Dec 2026, in discussion with the DDD session, which passed the answers on in writing. Text in quotation marks is Arun Patra's own; the rest is the DDD session's record. Nothing here is agreed until Arun Patra has reviewed the updated model.

| ID  | Date        | Answer from the domain expert                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | State   |
| --- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Q3  | 17 Dec 2026 | O14, first design consumer: "Design is the parent. Layout is one thing that happens in it and is typically one of the work products of the design, like SLD, BOM etc. Layout is what finally gets built; the user works at many levels like blocks, inverters, strings, tables, modules. Layout is complex and needs manual user interaction. No such thing as auto layout generation in Detail Design." Option (a): Detailed Design is the first design consumer.                                                                                                                                                                                                                                                                                      | Working |
| Q4  | 17 Dec 2026 | Layout: its requirements are discussed when the design contexts are modelled (phase 7). They do not block Site.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Working |
| Q5  | 17 Dec 2026 | O17, thin slice: yes. Import a KMZ, review and confirm, then show the site on a map with plot areas, the obstacle list, and a buildable-area preview with default setbacks. The preview is a read model in Site: not stored, not a design. An engineer checks it on 2 or 3 real sites.                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Working |
| Q6  | 17 Dec 2026 | O4: "A project starts at 0 sites. The user then adds 1 site. Without this 1 site, later work cannot start, like detail design. In a future release, multiple sites must be supported. We should not boil the ocean now, but it shouldn't be excessively onerous or very expensive to support multiple sites for a project later."                                                                                                                                                                                                                                                                                                                                                                                                                       | Working |
| Q7  | 17 Dec 2026 | O8: "At least 1 plot per site revision. The same applies to the future capability where the user draws the site and its plots by hand and gives lat/long, and to DXF, where they give the location. The Site, Plot and other domain models should not be bound to the method that sourced the site; informational notes or labels about the source are fine."                                                                                                                                                                                                                                                                                                                                                                                           | Working |
| Q8  | 17 Dec 2026 | O9 and O22: Site records each obstacle's type, shape, height and, for a line, its voltage. An obstacle belongs to the site, not to a plot. Whether a cable may cross an obstacle is decided per design, like setbacks; Site gives only a default per obstacle type. How a cable crosses (Hume pipe, trench) is decided in the design. "2 plots, separated by a 10 m road. An MV cable from a power block (ICR) in boundary A must be able to go to boundary B, where the MCR is." So cables may cross between plots, and 1 plant's electrical design spans plots. Streams: "crossable using Hume pipes if the user so desires, completely user dependent."                                                                                              | Working |
| Q9  | 17 Dec 2026 | O24: yes. Right-of-way is the default setback for a line, by voltage, and a design may override it. It is not a strip stored on the site.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Working |
| Q10 | 17 Dec 2026 | O10: phase 5 takes KML and KMZ only. DXF (with a location the user gives), drawing by hand, and DWG come in later phases, all producing the same Site model. Gaps up to 100 m are closed automatically and shown to the user. Ambiguous defects go to the user in review. Only an unreadable file, or one with no usable shape, is rejected. "Users should be shown what they uploaded. If the KML/KMZ opens in Google Earth, it should open in our product too. Then the user can see what we are talking about. Gradually, our UI capabilities can grow to give them tools to edit, mend and select." So review starts with the raw file on the map, with the defects highlighted on top. Arun Patra will supply 3 to 5 sample files, safe to commit. | Working |
| Q11 | 17 Dec 2026 | O11: yes. Store WGS 84, keep the source coordinate system as a record, and measure area and perimeter on the ground.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Working |
| Q12 | 17 Dec 2026 | O13: yes. Plot, obstacle, contour. The pinned state is a "site revision".                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Working |
| Q13 | 17 Dec 2026 | Defaults A8 to A13: all approved as written. A12 means no archiving in phase 5.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Working |
| Q14 | 17 Dec 2026 | Pre-bid: a backlog with no phase. Phase 7 is Detailed Design only.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Working |

What the answers change:

- **Q6:** A4 is confirmed. A site has its own ID and holds the `ProjectId`. "At most 1 site per project" is 1 rule, checked when a site is added, so relaxing it changes neither Site nor a pinned revision. The architecture's "exactly 1 site" is replaced by 0 or 1.
- **Q7:** a site revision holds at least 1 plot. A site's source is information only: no rule depends on it.
- **Q8:** the crossing rule in B7, and B8, are replaced. An obstacle carries no rules. Crossing joins setbacks in O1.
- **Q9:** the architecture's right-of-way buffer on the obstruction is replaced by a default setback.
- **Q10:** DXF and drawing on the map leave phase 5, where the architecture's phase table lists them.
- **Q12:** "site version" in earlier statements means "site revision". The word avoids a clash with the version behind an API's ETag (ADR 031).
- **Q5 and Q8:** the preview needs default setbacks, so the rules that give them belong to Site. Only overrides belong to the design.
- 6 questions follow: O26 to O31.

## Open questions

Arun Patra owns every question here. "When" says which phase needs the answer.

| ID  | Question                                                                                                                                                                                                                                                                                                                                 | Why it matters                                                     | When                                                  |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------- |
| O26 | What are the default setbacks: per obstacle type, per line voltage, and from a plot boundary (A6)?                                                                                                                                                                                                                                       | The buildable-area preview cannot be built without them            | Phase 5                                               |
| O27 | What is the full list of obstacle types? The architecture names tree, building, water body, road and transmission line; Q8 adds streams.                                                                                                                                                                                                 | Each needs a default setback                                       | Phase 5                                               |
| O28 | Which contents of a KML file must show? Suggested: points, lines and areas, with their names and folders. Image overlays, 3D models and links to other files are listed as not shown. Wrong if real site files rely on overlays.                                                                                                         | "Opens in Google Earth" is wider than site geometry                | Phase 5                                               |
| O29 | How is an open line that is not a boundary, such as a road, kept from being closed when its ends are within 100 m? And what happens to a gap over 100 m? Suggested: every automatic repair can be undone in review, and a larger gap is an ambiguous defect.                                                                             | A road could become a plot without anyone asking for it            | Phase 5                                               |
| O30 | What can the user do in review before drawing tools exist? Suggested: say whether a shape is a plot, an obstacle or left out; give an obstacle its type, height and line voltage; accept or undo a repair. Wrong if users expect to move corners in phase 5.                                                                             | A KML file does not say what a shape is                            | Phase 5                                               |
| O31 | Which engineer checks the thin slice, and on which 2 or 3 sites (Q5)?                                                                                                                                                                                                                                                                    | Proof that the model is right                                      | Phase 5, before it closes                             |
| O2  | Does contour belong to the Site context or to Terrain?                                                                                                                                                                                                                                                                                   | Who imports a survey, and the context map                          | Parked: phase 6, Terrain                              |
| O6  | What happens when a boundary change leaves land that the contour does not cover?                                                                                                                                                                                                                                                         | Follows from Q2                                                    | Parked: phase 6, Terrain                              |
| O1  | Requirement on the design context, for setbacks and crossings. A setback belongs to the design, and an override changes that design only. Whether a cable may cross an obstacle, and how, is decided per design. Cables may cross between plots, and 1 plant's electrical design spans plots. Site gives the defaults per obstacle type. | Site must supply each obstacle's type and, for a line, its voltage | Parked: phase 7, Detailed Design                      |
| O3  | Is the grid substation a separate model with its own versions (A1)?                                                                                                                                                                                                                                                                      | What a design pins                                                 | Parked: no phase yet                                  |
| O16 | What must the model not rule out for wind and BESS?                                                                                                                                                                                                                                                                                      | The platform is meant to grow into both                            | Last, as 1 check                                      |
| O19 | Do pre-bid and detailed design stay 2 contexts (ADR 016, B15)?                                                                                                                                                                                                                                                                           | Not a Site decision                                                | Parked: pre-bid is a backlog (B16, Q14). Outside Site |
| O20 | Is contracted capacity on the Project or the Contract (ADR 030, B3)?                                                                                                                                                                                                                                                                     | Not a Site decision                                                | Outside Site                                          |
| O21 | Do rules run in the backend only, or also in the browser through Kotlin Multiplatform?                                                                                                                                                                                                                                                   | Not a Site decision                                                | Outside Site                                          |
| O23 | Does Plant Sizing report a land shortfall without stopping the work (A3)?                                                                                                                                                                                                                                                                | Not a Site decision                                                | Outside Site                                          |

### Closed questions

| ID  | Question                                                                                               | Closed by |
| --- | ------------------------------------------------------------------------------------------------------ | --------- |
| O4  | The site's identity and sites per project                                                              | Q6        |
| O5  | What makes a new site revision                                                                         | Q13 (A8)  |
| O7  | Whether plots and obstacles keep their identity                                                        | Q13 (A9)  |
| O8  | Whether a site can have no plot. The plant boundary and the table area belong to the design (B11, Q3). | Q7        |
| O9  | Which obstacle facts belong to Site                                                                    | Q8        |
| O10 | Formats and defects. Details continue in O28 to O30.                                                   | Q10       |
| O11 | Coordinates and measurement                                                                            | Q11       |
| O12 | Source, accuracy and survey date                                                                       | Q13 (A10) |
| O13 | Plot, obstacle, contour, site revision                                                                 | Q12       |
| O14 | First design consumer                                                                                  | Q3        |
| O15 | Who sees the location                                                                                  | Q13 (A11) |
| O17 | Thin slice. Who checks it continues in O31.                                                            | Q5        |
| O18 | Archiving with the project                                                                             | Q13 (A12) |
| O22 | An obstacle belongs to the site                                                                        | Q8        |
| O24 | Right-of-way                                                                                           | Q9        |
| O25 | Time zone                                                                                              | Q13 (A13) |

## Agreed

| Date        | What was agreed                                                                                                                                                                 | By         |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| 17 Dec 2026 | Q1b: a setback belongs to the design, not to the site, and an override changes that design only. [Pull request 22](https://github.com/rensaar/solarlayout-groundmount/pull/22). | Arun Patra |
