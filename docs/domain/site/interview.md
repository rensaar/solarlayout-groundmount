# Site: domain interview record

This file records what the domain expert, Arun Patra, has said about Site, for [issue 17](https://github.com/rensaar/solarlayout-groundmount/issues/17). It holds answers, not conclusions: the model is in [model.md](model.md), and decisions go in ADRs.

**The model is agreed.** Arun Patra agreed it on 17 Dec 2026 ([Agreed](#agreed)). The statements below keep the state they had when they were recorded. Arun Patra also said that the inputs are not fixed and that not everything is known at the start, so a later statement can still change the model. Each statement has 1 of 3 states:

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
- Issue 17 suggests a thin slice that ends in a rough pre-bid result. That slice no longer fits. Q5 gives another one.
- The model must still not rule out pre-bid work.

## Input 3: 14 sample files, 17 Dec 2026

Source: 14 land files that Arun Patra supplied on 17 Dec 2026 and marked safe to commit. They are in [`fixtures/public/kml/`](../../../fixtures/README.md#files-marked-safe-to-commit). The statements are what Claude measured in the files, not what the domain expert said. What each one means for the model is a question, not a conclusion.

| ID  | What the files show                                                                                                                                                                                                                                                                                                         |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B17 | **Thousands of shapes.** 3 files are exports from CAD or land records. `lakhusar_input.kmz` holds 15,672 points, lines and areas, `Salgar.kmz` 4,184 and `Bellary.kmz` 755. Most are hatching, parcel edges and text. In `Bellary.kmz` and `Salgar.kmz`, 2 areas are the likely plots.                                      |
| B18 | **Points only.** `Bijabagri.kml` holds 112 survey points and no line or area. 49 of them, `bw` to `bw49`, run in order around a boundary of 2.6 ha, with no step above 26 m.                                                                                                                                                |
| B19 | **Plots that share edges.** `Budharmora.kmz` holds 8 survey parcels side by side, 24.4 ha together. Neighbours overlap by up to 220 m², or leave a gap of up to 0.4 m. A setback of 5 m around each parcel leaves 21.5 ha. Around the outer edge only, it leaves 23.2 ha.                                                   |
| B20 | **Areas with a hole.** 19 parcels in `Salgar.kmz` have 1 hole each.                                                                                                                                                                                                                                                         |
| B21 | **Boundaries that cross themselves.** In `Solapur.kmz`, the plot `P3_A` (38.0 ha) crosses itself in a loop of 0.29 m². 1 pond does the same, with a loop of 0.05 m².                                                                                                                                                        |
| B22 | **Names.** Files name their plots, such as `P1 (11.4 acres)` or the survey number `31/2`. A name can repeat: `Solapur.kmz` has 13 areas called `pond`. In `KORETI.kml`, 1 item called `0` holds 7 separate boundaries.                                                                                                      |
| B23 | **Transmission lines without a voltage.** 3 files draw 4 lines, named `TL` or `TL(Transmission Line)`. None gives the voltage.                                                                                                                                                                                              |
| B24 | **Obstacles partly outside the plots.** The 2 lines in `Solapur.kmz` are 8.3 km long, and 2.7 km of that is inside a plot. 4 of its 17 ponds reach past a plot's edge.                                                                                                                                                      |
| B25 | **A substation area.** `Bellary.kmz` has an area of 37.6 ha called `Bellary PS`, outside both plots. It is neither a plot nor an obstacle, and looks like the grid substation (O3).                                                                                                                                         |
| B26 | **Stated areas that differ.** In 3 files, the area written in the file is 17% to 21% below the area of the boundary drawn.                                                                                                                                                                                                  |
| B27 | **Files that break the KML rules.** `Salgar.kmz` is not well-formed XML, because 1 prefix is not declared. `KORETI.kml` has no KML namespace, and holds its boundaries outside an area element.                                                                                                                             |
| B28 | **Size.** `Salgar.kmz` is 0.4 MB, and 6.1 MB when unpacked. 1 boundary has 2,873 corners.                                                                                                                                                                                                                                   |
| B29 | **Points that are not corners.** In `Bijabagri.kml`, 63 of the 112 points record other things: ground levels, a gate, a borewell room and 25 points along a track (`rasta`). All 112 points joined in file order give a shape that crosses itself. The 49 `bw` points joined in file order give a valid boundary of 2.6 ha. |

**What the files do not show.** No file has an open boundary, an image overlay, a 3D model or a link to another file. None draws a road, stream or canal as a line or an area. So the 100 m rule (Q18), the "not shown" list (Q17) and the width of a drawn line (Q23) need test files made for the purpose. 4 synthetic files cover them, next to the samples.

Questions O35 to O44 follow from these statements and from the answers to O32 to O34.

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
- **Q10:** DXF and drawing on the map leave phase 5 ([ADR 038](../../adr/038-site-import-takes-kml-and-kmz-first.md)).
- **Q12:** "site version" in earlier statements means "site revision". The word avoids a clash with the version behind an API's ETag (ADR 031).
- **Q5 and Q8:** the preview needs default setbacks, so the rules that give them belong to Site. Only overrides belong to the design.
- 6 questions follow: O26 to O31.

### Answers to O26 to O31

The DDD session passed these on in writing on 17 Dec 2026, with its review of the model. Nothing here is agreed until Arun Patra has reviewed the updated model.

| ID  | Date        | Answer                                                                                                                                                                                                                                                                | State   |
| --- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Q15 | 17 Dec 2026 | O26: Arun Patra delegated the starting values of the default setbacks to the DDD session, and can edit them at build time. The values and their sources are in the table below. They ship as seed data, not constants, so the table can change without a code change. | Working |
| Q16 | 17 Dec 2026 | O27: yes. The obstacle types are tree, building, water body, stream, canal, road, transmission line and other.                                                                                                                                                        | Working |
| Q17 | 17 Dec 2026 | O28: yes. Show every point, line and area, with its name and folder. Image overlays, 3D models and links to other files are listed as "not shown", and links are never followed.                                                                                      | Working |
| Q18 | 17 Dec 2026 | O29: yes. Every automatic repair is shown and the user can undo it. A gap over 100 m goes to the user.                                                                                                                                                                | Working |
| Q19 | 17 Dec 2026 | O30: yes. The user marks each shape as plot, obstacle or left out; gives each obstacle its type, height and line voltage; and accepts or undoes repairs. No moving corners in phase 5.                                                                                | Working |
| Q20 | 17 Dec 2026 | O31: Arun Patra checks the thin slice, on the sample files that Arun Patra supplies.                                                                                                                                                                                  | Working |
| Q21 | 17 Dec 2026 | DXF, drawing by hand and DWG are a backlog with no phase, like pre-bid. This is [ADR 038](../../adr/038-site-import-takes-kml-and-kmz-first.md).                                                                                                                      | Working |

#### Default setbacks (Q15, Q22)

The DDD session set these values. "Guideline" is the right-of-way guidelines of the Ministry of Environment and Forests (MoEF), 5 May 2014, which the DDD session read in the copy on the Central Electricity Authority's site. The setback is half the right-of-way width, measured from the centreline. "Estimate" has no outside source, and is wrong if a standard, a utility or an engineer's practice gives another figure.

| From                          | Default setback | Source                          |
| ----------------------------- | --------------- | ------------------------------- |
| Transmission line, 11 kV      | 3.5 m           | Guideline, from a width of 7 m  |
| Transmission line, 33 kV      | 7.5 m           | Guideline, from a width of 15 m |
| Transmission line, 66 kV      | 9 m             | Guideline                       |
| Transmission line, 110 kV     | 11 m            | Guideline                       |
| Transmission line, 132 kV     | 13.5 m          | Guideline                       |
| Transmission line, 220 kV     | 17.5 m          | Guideline                       |
| Transmission line, 400 kV     | 23 m            | Guideline                       |
| Transmission line, 765 kV     | 33.5 m          | Guideline, from a width of 67 m |
| Transmission line, 1,200 kV   | 44.5 m          | Guideline, from a width of 89 m |
| Transmission line, ±500 kV DC | 26 m            | Guideline, from a width of 52 m |
| Transmission line, ±800 kV DC | 34.5 m          | Guideline, from a width of 69 m |
| Plot boundary                 | 5 m             | Estimate                        |
| Road                          | 5 m             | Estimate                        |
| Stream                        | 5 m             | Estimate                        |
| Canal                         | 10 m            | Estimate                        |
| Water body                    | 10 m            | Estimate                        |
| Building                      | 5 m             | Estimate                        |
| Tree                          | 0 m             | Estimate. Shading covers it.    |
| Other                         | 0 m             | Estimate                        |

#### Cable-crossing defaults (Q15, for O1 only)

Nothing in phase 5 uses these.

| A cable crosses                   | Default                                |
| --------------------------------- | -------------------------------------- |
| Between plots                     | Allowed                                |
| Transmission line                 | Allowed, underground                   |
| Road                              | Allowed                                |
| Stream, canal                     | Not allowed, unless the user allows it |
| Water body, building, tree, other | Not allowed                            |

### Review of the model

The DDD session reviewed the model at commit 88f4dc4 on 17 Dec 2026.

- **Site revision:** it becomes its own aggregate, named by the site and its number. A design refers to it from outside, so it cannot be an entity inside the site; and a site holding every revision would grow without limit.
- **Source:** it also holds the original file, with its checksum, size and type. The architecture keeps every original.
- **1 transaction:** confirming an import changes more than 1 aggregate. This is the only exception, and the ADR on revisions records it.
- **Default setbacks:** Detailed Design needs them too, so where they live may move in phase 7.
- **Importing again:** it is the only way to change a site in phase 5, so the review shows what changed against the current revision. Otherwise nobody can check A9.
- 3 questions follow: O32 to O34.

### Answers to O32 to O34

The DDD session passed these on in writing on 17 Dec 2026, with its final review of the model at commit 7cf3257. Text in quotation marks is Arun Patra's own; the rest is the DDD session's record. Nothing here is agreed until Arun Patra has reviewed the updated model.

| ID  | Date        | Answer                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | State   |
| --- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| Q22 | 17 Dec 2026 | O32: yes. A voltage that is not in the table takes the setback of the next higher voltage in the table. The DDD session also replaced the 11 kV and 33 kV estimates with the guideline's figures, and added ±500 kV DC, ±800 kV DC and 1,200 kV from the same table. "Above the highest" no longer arises below 1,200 kV.                                                                                                                                                                                                                                                                                                            | Working |
| Q23 | 17 Dec 2026 | O33: yes. For a road, stream or canal drawn as a line, the setback is measured from the line. In review the user may give the feature's width, which is added on both sides.                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Working |
| Q24 | 17 Dec 2026 | O34, after discussion: "Will it be detrimental if their plot vanishes and becomes blank and the entire design becomes invalid? User may have done design work and may have spent hours." A plot's ID means the piece of land, not its exact shape. A corrected plot keeps its ID, and its shape is what changes between revisions. On importing again, the system proposes matches by overlap. The user confirms "Plot 2, corrected" or marks a plot as new. Unchanged plots match automatically. Plots are not versioned separately: site revisions already version everything. Phase 5 has stable IDs and matching in review only. | Working |
| Q25 | 17 Dec 2026 | A requirement on Detailed Design (O1). Moving a design to a newer site revision is always the user's choice. It comes with an impact report: per plot, the area gained or lost, and the design elements that now fall outside the boundary or clash with an obstacle. Those elements are flagged, never deleted or moved automatically. The user fixes them by hand. A design on an older revision is never affected by a new revision.                                                                                                                                                                                              | Working |

What the answers change:

- **Q22:** the default setbacks table above. DC and AC lines of a similar voltage have different widths, so a voltage alone does not find the row (O43).
- **Q24:** it replaces the answer suggested in O34, and widens A9. An ID is kept for an identical shape, or for a match that the user confirms. The DDD session proposes the same rule for obstacles.
- **Q25:** it adds to O1. Site's part is a plot ID that means the same land in each revision, so that 2 revisions can be compared plot by plot.

Assumptions that follow:

| ID  | Assumption                                                                                                                                | What would prove it wrong                                                  |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| A14 | The drawn line is the middle of the road, stream or canal. So a width of 10 m adds 5 m on each side, before the setback (Q23).            | Files draw 1 edge of the feature, or the full width is meant on each side. |
| A15 | An obstacle may lie partly or wholly outside the plots. It is kept as drawn, and its setback still applies where it reaches a plot (B24). | Engineers want it cut at the plot's edge, or left out.                     |
| A16 | An area written in a file is not used. The product measures each boundary itself (B26).                                                   | The stated area is the contracted one, and must be compared.               |

### Second review of the model, and answers to O35 to O44

The DDD session checked the model at commit d727022 and approved it with changes, and passed on Arun Patra's answers in writing, both on 17 Dec 2026. The wording is the DDD session's. Nothing here is agreed until Arun Patra has reviewed the updated model.

| ID  | Date        | Answer                                                                                                                                                                                                                                                                                                                                                                                                                                                    | State   |
| --- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Q26 | 17 Dec 2026 | O35: yes. An unmarked shape is left out. The user marks shapes one at a time, by folder, or by selecting an area on the map. Confirming shows how many shapes are left out. An unmarked shape no longer stops the confirmation.                                                                                                                                                                                                                           | Working |
| Q27 | 17 Dec 2026 | O36: yes. Plots that touch, or lie within 1 m of each other, have no boundary setback between them, only around the outer edge.                                                                                                                                                                                                                                                                                                                           | Working |
| Q28 | 17 Dec 2026 | O37: yes. Overlapping plots are allowed and shown in review. The site's area counts shared land once.                                                                                                                                                                                                                                                                                                                                                     | Working |
| Q29 | 17 Dec 2026 | O38: no to the suggestion. Joining points is needed in phase 5. Survey points are joined in the order they appear in the file, because a walking survey records them in order. The result is shown as a draft plot with a warning, and the user accepts it or leaves the points out. If a file holds points for several plots, the user selects which points form each plot. This refines Q10: a points-only file is no longer refused, it makes a draft. | Working |
| Q30 | 17 Dec 2026 | O39: yes. A plot may have holes. A hole is not part of the plot's area, and the boundary setback applies along its edge.                                                                                                                                                                                                                                                                                                                                  | Working |
| Q31 | 17 Dec 2026 | O40: yes. An ID goes to at most 1 plot. On a split or merge, the piece with the largest overlap is proposed to keep the ID, and the user can change it. The other piece is new.                                                                                                                                                                                                                                                                           | Working |
| Q32 | 17 Dec 2026 | O41: yes. Plots and obstacles have a name, taken from the file and editable by the user. Names need not be unique.                                                                                                                                                                                                                                                                                                                                        | Working |
| Q33 | 17 Dec 2026 | O42: yes. A self-crossing loop up to 1 m² is removed automatically, shown, and can be undone. For a larger loop, the user chooses which part to keep.                                                                                                                                                                                                                                                                                                     | Working |
| Q34 | 17 Dec 2026 | O43: yes. A line is AC unless the user says it is DC. "Next higher voltage" looks only at lines of the same kind.                                                                                                                                                                                                                                                                                                                                         | Working |
| Q35 | 17 Dec 2026 | O44: the suggestion is not taken. Voltage may be "not known". The line then takes the largest AC setback in the table (1,200 kV, 44.5 m) and is flagged for the user to check. The reason: engineers often start before the utility confirms a voltage.                                                                                                                                                                                                   | Working |

What the DDD session's review settles:

- **Obstacles keep their ID** by the same rule as plots.
- **A14, A15 and A16** are accepted. For A16, the review shows the area written in the file next to the measured area, so that a large difference is noticed. It is information only, and is never used.
- **Rules that were Proposed** and are now confirmed: 1 shape per ID, a matched obstacle keeps its facts, no confirmation from an older revision, and the preview formula, with Q27 added.
- **1 transaction for 3 aggregates** on confirmation is the only exception, to be recorded in ADR 039.
- **`Bellary PS`** (B25) is left out in phase 5 and noted under O3.

What the answers change:

- **Q26** replaces the part of Q19 that has the user mark each shape.
- **Q29** replaces the part of Q10 that rejects a file with points only.
- **Q35** changes Q8 and Q19: a transmission line always has a voltage or "not known".
- **Q29 and B29:** in the only sample with points only, the points must be selected, although it holds 1 plot. A18 covers this.
- **Q32 and Q35** let a user change a name, or learn a voltage later. Phase 5 changes a site only by importing a file again (O45).

Assumptions that follow:

| ID  | Assumption                                                                                                                                                                                                                                                                                                                                                                              | What would prove it wrong                                                         |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| A17 | A usable shape is any point, line or area that has a position. A file with at least 1 opens as a draft. It cannot be confirmed until it has a plot (Q10, Q29).                                                                                                                                                                                                                          | A file with only a few points must be refused when it arrives.                    |
| A18 | All points are joined automatically only when a file has no line and no area. In any file, the user can select points and join them, and points that are not selected are left out. Points can also be selected by the start of their name, such as `bw`. The last point is joined to the first at any distance, so the 100 m rule does not apply. Joining makes plots only (Q29, B29). | Points must also make obstacles, or a long closing edge must be refused.          |
| A19 | A plot's perimeter is the length of its outer boundary. The site's perimeter is the length of the outer edge of its plots together, without shared edges. Holes are not counted in either (Q27, Q28, Q30).                                                                                                                                                                              | Engineers use the perimeter to measure a fence, and fence the holes or each plot. |
| A20 | A plot or an obstacle without a name in the file gets 1, such as "Plot 1". A matched plot or obstacle keeps the name it has in the current revision (Q32).                                                                                                                                                                                                                              | The name in the newest file must win.                                             |
| A21 | A line or a point has no area to overlap. It is proposed as the nearest obstacle of the same type within 10 m, and the user confirms the match (Q31).                                                                                                                                                                                                                                   | Corrected lines often move further than 10 m.                                     |
| A22 | A line starts as "not known" until the user gives a voltage. A voltage above the highest of its kind in the table, such as a DC line above ±800 kV, also takes 44.5 m and is flagged (Q34, Q35).                                                                                                                                                                                        | The user must choose "not known" on purpose, or such a line needs its own figure. |

### Third review of the model, and the answer to O45

The DDD session approved the model at commit dd54740 and passed on Arun Patra's answers in writing, both on 17 Dec 2026. The wording is the DDD session's. Nothing here is agreed until Arun Patra has reviewed the updated model.

| ID  | Date        | Answer                                                                                                                                                                                                                                                                                                                                                                  | State   |
| --- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Q36 | 17 Dec 2026 | O45: yes. The user can start a draft from the current revision without a file, and change names and obstacle facts (type, height, voltage, AC or DC), but no shapes. Confirming makes the next revision. In `SiteImport`, "comes from a file" becomes "a file, or the current revision". The source then records "edited from revision N" for a revision made this way. | Working |
| Q37 | 17 Dec 2026 | A19, confirmed: a perimeter follows the outer boundary. The site's perimeter leaves out shared edges. Holes are not counted.                                                                                                                                                                                                                                            | Working |

The DDD session also accepted A17, A18, and A20 to A22. It confirmed that a proposed match must be answered before confirming.

What the answers change:

- **Q36:** importing a file again is no longer the only way to change a site in phase 5. It stays the only way to change a shape, or to add or remove a plot or an obstacle.
- **Q37:** A19 is no longer an assumption.

1 assumption follows:

| ID  | Assumption                                                                                                                                    | What would prove it wrong                  |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| A23 | The width of a road, stream or canal drawn as a line can be changed in the same way. It is a fact that the user gave, not a shape (Q23, Q36). | A changed width must come with a new file. |

The DDD session accepted A23 on 17 Dec 2026, in its final check of the model at commit b5a72eb, and approved that commit.

### Answers before phase 5, to O47 to O52

Checking the phase 5 issue against the sample files raised 6 questions that the agreed model left open. The DDD session passed on Arun Patra's answers in writing on 17 Dec 2026, in [issue 28](https://github.com/rensaar/solarlayout-groundmount/issues/28), where they are called N1 to N6. The wording is the DDD session's.

| ID  | Date        | Answer                                                                                                                                                                                                                                                                                  | State   |
| --- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Q38 | 17 Dec 2026 | O47 (N1): on importing again, an identical shape starts marked as what it is in the current revision, with its name and facts. A confirmed match does the same.                                                                                                                         | Working |
| Q39 | 17 Dec 2026 | O48 (N2): a corrected obstacle is matched like with like: a line with lines and a point with points, within 10 m, measuring the largest distance between 2 lines. The type comes from the matched obstacle. An obstacle drawn as an area is matched by largest overlap, like a plot.    | Working |
| Q40 | 17 Dec 2026 | O49 (N3): a line is checked for a gap, and closed, only when the user marks it as a plot. An obstacle drawn as a line stays as uploaded. Only gaps move: a loop of up to 1 m² in any area is still removed when the draft starts. A boundary that was closed is then checked for loops. | Working |
| Q41 | 17 Dec 2026 | O50 (N4): for a gap over 100 m, or a repair the user has undone, the user closes it with a straight line or leaves the shape out. For any other defect, such as fewer than 3 different corners, the user leaves the shape out.                                                          | Working |
| Q42 | 17 Dec 2026 | O51 (N5): accuracy and survey date are 2 optional fields when starting an import from a file.                                                                                                                                                                                           | Working |
| Q43 | 17 Dec 2026 | O52 (N6): the site's perimeter follows the outer edge, as the setback does: plots within 1 m of each other count as joined.                                                                                                                                                             | Working |

What the answers change:

- **Q38** completes Q24 and Q26. Without it, an unchanged plot that nobody marked again would be left out.
- **Q39** replaces "the nearest obstacle of the same type" in A21. A shape fresh from a file has no type yet.
- **Q40** moves 1 step in the first sequence. In `lakhusar_input.kmz`, 7,267 of 14,064 lines have ends within 100 m of each other, and most are not boundaries. In `Solapur.kmz`, 1 of the 2 small loops is in a pond, so loops cannot wait for "mark as plot".
- **Q43** completes Q37. In `Budharmora.kmz`, the perimeter is 2,491 m with the gaps joined, and 3,050 m without.

Assumptions that follow. Building the rules needed them, and nobody has stated them:

| ID  | Assumption                                                                                                                                                                                                                  | What would prove it wrong                                                  |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| A24 | When the user undoes the removal of a small loop, the user then chooses which part to keep, as for a larger loop. A straight line closes a gap, not a loop (Q33, Q41).                                                      | The user expects to keep the loop in the plot.                             |
| A25 | An area whose boundary is not closed in the file is checked for the gap when the draft starts, because the file already says it is an area. No sample file has one (Q40).                                                   | Such an area must wait until the user marks it.                            |
| A26 | The review shows a plot or an obstacle as corrected when its shape, its name or its facts changed, and as unchanged only when all are the same (Q24, Q36).                                                                  | Engineers want a changed name or voltage shown apart from a changed shape. |
| A27 | Selecting a map area takes the shapes that lie wholly inside it. Selecting a folder takes the folders inside it too. Points are passed over when the selection is marked as a plot (Q26).                                   | Engineers expect a shape that only touches the map area to be taken.       |
| A28 | A plot can be drawn as a line in the corrected file. The line is compared as if it were closed, when its gap is up to 100 m. Plots are matched before obstacles drawn as areas, and each shape is proposed once (Q24, Q39). | Corrected files never draw a plot as a line.                               |
| A29 | The user can undo what the user resolved too, such as a kept part, and not only what was repaired automatically. The defect is then open again (Q18, Q41).                                                                  | A choice about a defect is final.                                          |
| A30 | Land that 2 plots share counts as an overlap only above 1 m², the same limit as for a loop. Less is an error of drawing: it is not shown, and it proposes no match (Q28, Q31, Q33).                                         | Engineers want each overlap shown, however small.                          |
| A31 | A name has at most 120 characters, and a longer name in a file is cut. The longest name in the sample files has 64 (Q32).                                                                                                   | Real files hold longer names that must stay whole.                         |

### The answer on Salgar.kmz

Building the rules found 1 survey parcel of about 5 ha in `Salgar.kmz` with a hole that crosses its outer edge. By Q41 it could only be left out. Arun Patra answered on 17 Dec 2026, in the DDD session's [review of pull request 29](https://github.com/rensaar/solarlayout-groundmount/pull/29#issuecomment-7811495481).

| ID  | Date        | Answer                                                                                                                                                                           | State   |
| --- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Q44 | 17 Dec 2026 | A hole that crosses its plot's outer edge is cut at the edge automatically, shown as a repair, and can be undone. After an undo, the shape can only be left out. It refines Q41. | Working |

In that parcel, about 341 m² of the hole lies outside the outer edge. Cutting the hole leaves about 4.7 ha.

An assumption that follows:

| ID  | Assumption                                                                                                                                                                                                                                                                                                                            | What would prove it wrong                                                                   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| A32 | The cut is made when the draft starts, in any area, as for small loops. A hole is cut only when 1 part of land is left, not counting parts of up to 1 m². When the hole divides the land into more parts, lies wholly outside or covers the whole area, it is "any other defect", and the shape can only be left out (Q33, Q41, Q44). | Real files hold plots that a crossing hole divides, and engineers expect to keep the parts. |

The same review accepted A24 to A31. It made 1 suggestion on A26, for the review screen and not for the model: "corrected" says what changed, which is the shape, the name or the facts. A changed shape matters far more to design work than a renamed plot. The review screen comes with pull request 4 of issue 28.

### Assumptions from building the import

Reading the files and storing the draft needed 2 choices that no answer covers. The DDD session accepted both on 18 Dec 2026, in its [review of pull request 30](https://github.com/rensaar/solarlayout-groundmount/pull/30#issuecomment-7819278443).

| ID  | Assumption                                                                                                                                                | What would prove it wrong                                     |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| A33 | A site whose centroid lies in 2 time zones at once, as on disputed land, takes the first by name (A13).                                                   | A design there needs the other zone, or the user must choose. |
| A34 | In a KML file, a document inside another element groups shapes as a folder does, and a folder without a name adds nothing to a shape's folder (Q17, Q19). | Users need to mark by a folder that has no name.              |

### Answers on pull request 30

Arun Patra answered on 18 Dec 2026, in the same review.

| ID  | Date        | Answer                                                                                                                                                                       | State   |
| --- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Q45 | 18 Dec 2026 | A32 stays. A hole that crosses the outer edge and divides a plot into parts is not cut, so the shape can only be left out. Look at it again when a real file shows the need. | Working |

The review also agreed that a recorded GPS track is listed as not shown, so the user is told of it (Q17). Whether to read it as a line stays open (O53).

### The notice about a split plot

On 18 Dec 2026, in its [review of pull request 31](https://github.com/rensaar/solarlayout-groundmount/pull/31#issuecomment-7821223265), the DDD session suggested that the review names the pieces of a split plot that nobody has marked. A shape that is not marked is left out (Q26), so a quick confirmation could lose part of a plot's land unnoticed. Building it needed 1 choice that no answer covers:

| ID  | Assumption                                                                                                                                                                                                                                                                                                                                                                                                 | What would prove it wrong                                                                   |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| A35 | A piece of a split plot is an area in the new file that nobody has marked, and that covers more than 1 m² of the land that the plot loses. Pieces are counted only for a plot that is matched, proposed or confirmed: a plot with no match is removed, and shows only the removed notice (Q55). An area inside the corrected plot or inside another piece, such as a pond, is not a piece (Q26, Q31, A30). | Files draw a piece as an open line, or the review names areas that are no part of the plot. |

### Readiness, from the review of the UI library

On 18 Dec 2026 the repository session compared the UI library's site pages (`@rensaar/ui` 2.3.0) with this model. The library worked out in the browser what stops a confirmation, and counted a joined plot that is not accepted among those things. The DDD session put both to Arun Patra, who answered on 18 Dec 2026.

| ID  | Date        | Answer                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | State   |
| --- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Q46 | 18 Dec 2026 | The import answers "can it be confirmed?" with its readiness, worked out by the domain and again after every command, and shown on the import's summary. Blockers, each with its kind and its shapes: an open defect in a used shape, a match to answer, an obstacle without a type or height, and no plot. Notices, which never block, each with its kind and its shapes: shapes not marked, which are left out; a split plot's unmarked pieces (A35); lines to check; and joined plots not accepted. Confirming refuses with the same blockers, so the screen and the API cannot disagree. | Working |
| Q47 | 18 Dec 2026 | A joined plot that is not accepted does not stop the confirmation. It is left out like any unmarked shape, and shown as a notice. If it is the only plot, "no plot" stops the confirmation anyway.                                                                                                                                                                                                                                                                                                                                                                                           | Working |
| Q48 | 18 Dec 2026 | A split plot's unmarked pieces and the lines to check are notices, not blockers.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Working |
| Q49 | 18 Dec 2026 | Q44 and Q41 stand. A hole that crosses the outer edge is cut automatically, shown and can be undone; after an undo, the shape can only be left out. Any other defect is never a rejection, which is only for a file that cannot be read: it stays open, and the shape can only be left out.                                                                                                                                                                                                                                                                                                  | Working |

| ID  | Assumption                                                                                                                                                                                    | What would prove it wrong                                            |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| A36 | A draft from an older revision than the current one is a blocker too, so that readiness names every reason a confirmation would refuse (rule from the DDD review, on the pattern of ADR 031). | Arun Patra wants it shown another way, such as only when confirming. |

In its [review of pull request 34](https://github.com/rensaar/solarlayout-groundmount/pull/34#issuecomment-7824768940), the DDD session read "kind, count and shapes" in Q46 as 1 item for each kind with its count. The shapes behind a kind come from the list of shapes and the map, filtered by that kind, because a file can hold over 15,000 shapes that are not marked. A36 and 2 notices on 1 shape were agreed.

The DDD session also suggested that the contract give "other" defects a reason, such as fewer than 3 different corners, or a hole that divides the plot (A32), so that the design system can say why. It was open as O54, and is answered below.

### The reason for an "other" defect

Arun Patra answered O54 on 18 Dec 2026, through the DDD session: keep the 3 reasons the import finds, as named. The reason is on the defect, only when its kind is "other".

| ID  | Date        | Answer                                                                                                                                                                                                                                                                                                                                                                    |
| --- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q50 | 18 Dec 2026 | An "other" defect has 1 of 3 reasons. Too few corners: a boundary has fewer than 3 different corners. Hole cannot be cut: a hole crosses the outer edge, and cutting it would divide the land, leave the hole wholly outside, or remove the whole area (A32). Loop in a hole: a hole's boundary crosses itself with a loop over 1 m², or a ring has no part with an area. |

### Answers on Q50, the land file limit and O55

Arun Patra answered all 3 on 18 Dec 2026, through the DDD session. Q53 closes O55.

| ID  | Date        | Answer                                                                                                                                          |
| --- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Q51 | 18 Dec 2026 | "In Q50, 'a ring' means a ring of the hole only."                                                                                               |
| Q52 | 18 Dec 2026 | "The land file limit is 25 MB, as a setting, not a domain rule. Check it against the sample files (Q20) and raise it if a real file is bigger." |
| Q53 | 18 Dec 2026 | "An outer boundary that encloses no area gets the reason too few corners, read as fewer than 3 corners that are not on 1 line."                 |

Q52 makes the limit a setting of the application, so the model has no rule for it. The largest sample file is under 0.5 MB (B28).

### The width of a boundary with no area

Building Q53 needed a figure that no answer gives: how narrow an outer boundary can be before it encloses no area. The DDD session asked for it to be recorded as an assumption, in its [review of pull request 37](https://github.com/rensaar/solarlayout-groundmount/pull/37).

| ID  | Assumption                                                                                                                                                                                                     | What would prove it wrong                                                  |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| A37 | An outer boundary whose corners all lie in a strip up to 1 mm wide encloses no area (Q53), so the shape can only be left out. 1 mm is far above rounding and far below the land data, as for edges that touch. | A real land file holds a plot narrower than 1 mm that is meant to be land. |

### Plots and obstacles that the confirmation removes

Testing the review of a new file, the repository session picked the shape that matched Plot 1 for Plot 2. Plot 1 was then left with no shape, and nothing before the confirmation said that it would be removed, except the map's Changes view. The DDD session took this to Arun Patra, who answered on 18 Dec 2026, through the DDD session. It applies whether the shape was picked for another plot or obstacle, or the new file does not have it.

| ID  | Date        | Answer                                                                                                                                                                                     |
| --- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Q55 | 18 Dec 2026 | "A plot or obstacle of the current revision that the confirmation removes is a notice: shown with a count before confirming and in the confirm dialog. It does not stop the confirmation." |

### Why a shape cannot be chosen

Reviewing the web app, the DDD session found that the screen worked out why a shape cannot be chosen for a plot or obstacle, so the rules that choose candidates were kept in 2 places. The domain now gives the reason with the list.

| ID  | Assumption                                                                                                                                                                                                                                                                                                                                                                                                                                              | What would prove it wrong                                                 |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| A38 | When the user chooses another shape for a plot or obstacle, the list names every shape of the draft. A match candidate has its overlap or match distance. Any other shape has why it cannot be chosen: a point is not a plot (A27); joined points make plots only (Q29); its kind is not the obstacle's (Q39); it shares no land with it (Q24, Q39); it lies further than the limit, 10 m, which comes with it (Q39); or it can only be left out (Q56). | People reviewing a file would rather see only the shapes they can choose. |

### A shape that can only be left out

The model said that a shape with an open "other" defect, or a hole cut that was undone, can only be left out, but marking it was not refused: the confirmation stopped it later, with an open defect. The DDD session took this to Arun Patra, who answered on 18 Dec 2026, through the DDD session.

| ID  | Date        | Answer                                                                                                                                                                                                                                                                          |
| --- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q56 | 18 Dec 2026 | "A shape that can only be left out (Q41, Q44) cannot be marked as a plot or obstacle. The mark is refused. A corrected plot drawn with such a defect is not proposed as the match, so the old plot shows as removed (Q55) unless the user fixes the file and imports it again." |

### The name of a joined plot

Checking the web app, the repository session found that a plot joined from a file of only points (Q29) had no name until the user accepted it, so its row in the shape list was empty. The DDD session answered on 18 Dec 2026 that the user needs to know which row it is before accepting it.

| ID  | Assumption                                                                                                                                                                                                                                                    | What would prove it wrong                                                                 |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| A39 | A plot joined from a file of only points is named when it is joined, by the rule for a plot without a name in the file, such as "Plot 1" (A20). Accepting it keeps that name, and confirming a match still gives it the current plot's name. Answered by Q57. | Arun Patra wants a joined plot named only when it is accepted, or named after its points. |

Arun Patra answered on 18 Dec 2026, in the DDD review of pull request 50.

| ID  | Date        | Answer                                                                                                                                              |
| --- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q57 | 18 Dec 2026 | "A plot joined automatically from a file of only points is named when it is joined, by the A20 rule, and keeps that name when the user accepts it." |

### 1 change in progress

In the hand test of the import ([issue 49](https://github.com/rensaar/solarlayout-groundmount/issues/49)), a project had 2 drafts open from the same revision. Confirming 1 would have stopped the other from being confirmed, and nothing said so. Arun Patra answered on 19 Dec 2026, through the DDD session, in [issue 61](https://github.com/rensaar/solarlayout-groundmount/issues/61).

| ID  | Date        | Answer                                                                                                                                                                                                                                                                       |
| --- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q58 | 19 Dec 2026 | "A project has at most 1 change in progress: 1 open draft, however it was started, by importing a file or by editing names and facts."                                                                                                                                       |
| Q59 | 19 Dec 2026 | "While a change is in progress, the project and site pages offer only Continue, which opens it. Discard is offered only inside the review, where the user sees the work. Import a file and Edit names and facts are not offered until the change is confirmed or discarded." |
| Q60 | 19 Dec 2026 | "The backend refuses a second draft anyway, as a safety net for a double click, 2 tabs or 2 requests at the same moment. The user does not normally see this."                                                                                                               |
| Q61 | 19 Dec 2026 | "A draft that started from an older revision than the current one still cannot be confirmed. It stays as a safeguard."                                                                                                                                                       |
| Q62 | 19 Dec 2026 | "Projects that already have more than 1 open draft keep the most recently changed one. The others are discarded, not deleted."                                                                                                                                               |
| Q63 | 19 Dec 2026 | "The rule holds for every context with a draft. It is written once, as an ADR, and each context's model cites it."                                                                                                                                                           |

Q59 is the wording as Arun Patra revised it the same day. Before that, the pages offered Discard too.

The reason: more than 1 open draft is confusing and invites trouble. For now the product has a single licence and a single user. Drafts for several people are looked at again when full B2B teams arrive, by a new ADR. Q63 is [ADR 043](../../adr/043-one-change-in-progress-per-project.md).

### Who measures the land

The site page showed 4,491.1 ha for the 1 plot of a site of 4,481.6 ha, with a note about shared land that was not there. The browser had measured the plot by another method than the domain. Arun Patra answered on 19 Dec 2026, through the DDD session.

| ID  | Date        | Answer                                                                                                                                                        |
| --- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q64 | 19 Dec 2026 | "The domain measures every figure the screens show: a plot's area and perimeter, a line's length, an obstacle's area or length. The screens measure nothing." |

How it is measured is [ADR 041](../../adr/041-site-geometry-in-wgs84-measured-on-a-local-plane.md).

### Proposed matches and undone repairs

In the hand test of the import ([issue 49](https://github.com/rensaar/solarlayout-groundmount/issues/49#issuecomment-7869621354)), the raw Lakhusar file was imported after its cleaned copy was confirmed. A hatch triangle of 0.81 ha was proposed as the corrected Boundary 1, a plot of 1,602 ha, and 731 hatch triangles were counted as pieces of split plots. In other files, a repair that the user undid was shown with a reason that was not true, such as a gap of 40 m that is "more than the 100 m that closes by itself". Arun Patra answered both on 19 Dec 2026, through the DDD session. The work is [issue 78](https://github.com/rensaar/solarlayout-groundmount/issues/78).

| ID  | Date        | Answer                                                                                                                                                                            |
| --- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q65 | 19 Dec 2026 | "A shape is proposed as a corrected plot or obstacle only if it covers at least half of the current one. Otherwise nothing is proposed, and the user can still choose any shape." |
| Q66 | 19 Dec 2026 | "A repair that the user undoes has its own state, undone: the defect is open again because the user undid the repair, and the screen says so."                                    |

Q65 narrows Q24 and Q39 for areas. An obstacle drawn as a line or a point is still proposed by distance (Q39). "Any shape" means any shape that A38 allows, including 1 that covers less than half, and the user starts from the removed plot or obstacle. The DDD session agreed this reading on 19 Dec 2026.

Read alone, Q65 would propose nothing for a plot that splits into pieces of less than half each, against Q31. Arun Patra answered that too, on 19 Dec 2026, through the DDD session:

| ID  | Date        | Answer                                                                                                                                                                                       |
| --- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q67 | 19 Dec 2026 | "When a plot is split into pieces, the largest piece is still proposed as the corrected plot if the pieces together cover at least half of the plot. The plot then keeps its ID (Q24, Q31)." |

The pieces are the shapes in the new file that each share more than 1 m² with the plot (A30). 2 pieces of 45% each propose the larger one. The hatch triangles of the raw Lakhusar file cover about 1.6% of Boundary 1 together, so nothing is proposed.

The DDD session refined A35 in the same review: pieces of a split plot are counted only for a plot that has a match. This is not Arun Patra's answer, so A35 stays an assumption. On 20 Dec 2026 it added that an area inside another piece is not a piece either.

Q66 says what undoing a repair does. Undoing a choice of the user's own (A29) needed 1 more assumption, which the DDD session agreed on 19 Dec 2026:

| ID  | Assumption                                                                                                                                                                                                                   | What would prove it wrong                                                                    |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| A40 | When the user undoes a choice of their own, such as a gap closed with a straight line, the defect goes back to the state it had before that choice: undone when the user had undone a repair, and open otherwise (Q66, A29). | Engineers expect each undo to show as undone, also where nothing was repaired automatically. |

### The site boundary

Arun Patra set a goal for the import on 19 Dec 2026: "the KMZ contains the cadastrals, but the KMZ was given by the user and its intended site area was the land that the boundary contains. Our system should not be worried about what was inside." Nobody can work through thousands of small plots 1 by 1. These are the answers of the same day, through the DDD session:

| ID  | Date        | Answer                                                                                                                                                                                                                                          |
| --- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q68 | 19 Dec 2026 | "The site boundary is a plot. No new concept. The import suggests which outlines to mark as plots."                                                                                                                                             |
| Q69 | 19 Dec 2026 | "The import suggests every clean outline that holds other shapes, including an outline joined from the line pieces of 1 folder, largest first, with its name, folder and area. It never guesses from names. The user ticks the ones they want." |
| Q70 | 19 Dec 2026 | "When the user accepts an outline as a plot, the shapes inside it are left out together and counted once, not 1 by 1. Obstacles inside still matter, and are listed for the user to mark."                                                      |
| Q71 | 19 Dec 2026 | "Nothing inside an accepted plot is left out unseen. 1 notice says how many areas are inside the plot and opens their list on the map. The user marks what matters, such as ponds, and then leaves the rest out in 1 step."                     |

Q71 replaces the words "left out together" in Q70: the shapes inside are left out in 1 step, by the user. It came from a check on 2 files. Leaving out each area inside a plot at once would have hidden both ponds in `Balaton.kmz`, and 12 of the 17 ponds in `Solapur.kmz`.

The DDD session agreed these assumptions on 19 Dec 2026:

| ID  | Assumption                                                                                                                                                                                                                                                                                                                | What would prove it wrong                                                                       |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| A41 | Replaced by Q72 on 20 Dec 2026. It said that an outline drawn as pieces that touch is suggested as the pieces, as drawn.                                                                                                                                                                                                  | Proved wrong in the hand test, by raw Lakhusar and Salgar.                                      |
| A42 | Only areas and lines count as the other shapes that a closed line holds. A point does not, because many parcels hold their own label. An outline inside another suggested outline is not suggested. Q76 replaces the rest of this: a drawn area is suggested whatever it holds.                                           | The intended boundary is a closed line that holds only points, or lies inside a larger outline. |
| A43 | A shape is inside an outline or a plot when at least 95% of its area, or of its length for a line, lies inside. A point is inside when it lies in it (Q69, Q71).                                                                                                                                                          | In a real file, a shape that is 5% outside a plot belongs to the land beyond it.                |
| A44 | Lines of 1 folder are joined where their ends meet, within 1 mm. The joined line is then closed when its gap is within the gap limit (Q18). An outline is clean when no defect is left open in it after the automatic repairs. When the user accepts it, it gets the checks of any shape marked as a plot (Q40, Q69).     | A file draws a boundary with several gaps, or in lines of more than 1 folder.                   |
| A45 | A line drawn twice in 1 folder counts once when lines are joined. The largest outline in raw Lakhusar, Boundary 1 of the cleaned file, is closed by 220 lines, and then its first 2 lines are drawn again (Q69).                                                                                                          | In a real file, a repeated line has its own meaning.                                            |
| A46 | There is no smallest size for a suggested outline. A small 1 comes last, because the largest comes first (Q69).                                                                                                                                                                                                           | A file suggests so many small outlines that the list is no help.                                |
| A47 | The notice of Q71 counts the areas, lines and points inside a plot. It is about each plot of a draft from a file, also 1 that the user marked without a suggestion. It counts the shapes that have no mark yet, and ends when each has 1. Those shapes are not counted again in the notice of shapes not marked.          | People want the notice only for a suggested outline, or miss the shapes in the other notice.    |
| A48 | The suggestions are worked out once, from the file, when the draft starts. Marking a shape does not change them, so accepting an outline does not bring up the smaller ones inside it. Changed by A55 on 20 Dec 2026: after a fix to an area that may be a boundary, they are found again.                                | People leave out a large outline and expect the next ones inside it to be suggested.            |
| A49 | An outline joined from lines has no name of its own. When it is accepted, it gets a name by the rule for a plot without a name, such as "Plot 1" (A20, Q57), and its folder is shown beside it. Folder names from CAD, such as "Polyline [1DD2E]" in raw Lakhusar, say nothing to the user. The user can change the name. | Files come whose folders carry real names, such as "Boundary 1", that users expect to keep.     |

The lines that an accepted outline was joined from stay in the draft as uploaded, as points do (Q29). They are parts of the plot, so they count neither as inside it nor as left out. An accepted outline is matched with the current revision like any other shape (Q24, Q65), so a corrected boundary that the new file draws in pieces can keep its ID.

The DDD session gave these rules on 19 Dec 2026, in its reviews of the contract and the backend. A49 is an assumption.

- **Accepted:** an outline is accepted while its shape is marked as a plot, however that happened. It is worked out from the mark and not kept apart, so it ends when the mark changes.
- **Name:** A49. It first took the name of the folder, until the real file showed what those names are.
- **Not acceptable:** an outline whose shape can only be left out, after its repair was undone, cannot be accepted (Q56). The list of outlines says so, with the cause, so that the screen does not offer it. Since A55, the undo of its repair finds the outlines again, so such a shape leaves the list instead.
- **A single closed line:** it is suggested as that line, with its own name. Accepting it marks the line as a plot and adds no shape.
- **A shape inside 2 plots:** it is in the list of each plot, and it counts once in the notice's total. Leaving out the rest of 1 plot leaves it out for the other plot too.

A read-only test with these rules, on 19 Dec 2026, gave the results below. Q72 changed them on 20 Dec 2026 ([the hand test](#the-hand-test-of-the-site-boundary)).

| File                 | Suggested                                                                                                                                                                                                                                | Areas inside each 1, in order     |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| `Balaton.kmz`        | 1 outline of 23.4 ha                                                                                                                                                                                                                     | 2, both ponds                     |
| `Solapur.kmz`        | Its 6 plots, 149.0 to 20.9 ha                                                                                                                                                                                                            | 2, 5, 1, 6, 1 and 2: the 17 ponds |
| `Bellary.kmz`        | 2 outlines of 261.1 and 138.5 ha                                                                                                                                                                                                         | None, only lines and points       |
| `Salgar.kmz`         | 6 outlines: 4 villages of 3,103.0 to 1,172.6 ha, then 2 of 1,011.9 and 650.5 ha                                                                                                                                                          | 1,179, 335, 297, 321, 346 and 161 |
| `lakhusar_input.kmz` | 15 outlines: 1 of 1,602.3 ha (Boundary 1 of the cleaned file), 2 of 661.5 and 659.6 ha (the halves of its Boundary 2), then 12 of at most 4.7 ha. 13 are closed as drawn, and 2 small ones by the gap limit, over gaps of 71 m and 60 m. | 375, 151 and 214 for the first 3  |

`Kudlugi.kmz`, `Budharmora.kmz` and the cleaned Lakhusar file hold plots with nothing but points inside, so they get no suggestion.

2 effects of these rules are for Arun Patra to look at in the hand test, before the work is merged:

- **A notice for 1 label point.** Each of the 8 parcels in `Budharmora.kmz` holds its own label, so each gets a notice (A47).
- **A small plot proposed as a boundary.** When a new file holds only the small plots inside a boundary, and they cover at least half of it together, the largest small plot is proposed as the corrected boundary (Q67). The user can refuse it.

### The hand test of the site boundary

Arun Patra tested the import by hand on 20 Dec 2026, on 7 sample files, in 16 steps ([pull request 79](https://github.com/rensaar/solarlayout-groundmount/pull/79)). These are Arun Patra's words on which land is 1 boundary:

| File                 | What the import suggested               | Arun Patra's words                                                                                                                                                                                                                           |
| -------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Solapur.kmz`        | 6 outlines                              | "Yes, it shows all 6 plots."                                                                                                                                                                                                                 |
| `Salgar.kmz`         | 6 outlines: 4 villages, then 2 patches  | "outside boundary is the one. That I would say which makes most sense for the auto detected, auto suggested kind of thing." "If they do not want it, if they want to select certain areas, they could just go ahead and select manual mode." |
| `Bellary.kmz`        | 2 outlines                              | "yes we want tehse two."                                                                                                                                                                                                                     |
| `lakhusar_input.kmz` | 15 outlines                             | "Outline 3 and Outline 2 share teh same edge and should have been one plot. If we see closely, Outline 1 is sperated from outline 2 by some spacing and hence those two are seperte."                                                        |
| `Budharmora.kmz`     | None. Its 8 parcels were marked by hand | "it looks like everything in this plot, if you see, is all coming under one big outer boundary. So that is what could have been suggested"                                                                                                   |

On the notices for the 8 parcels of `Budharmora.kmz`, each about its own label point, Arun Patra said: "It is just way too much noise."

2 more statements from the test are Working statements:

- The parcels in a file such as `Budharmora.kmz` are the land of different owners, which a developer, an IPP or an EPC may have contracted or taken on a lease.
- Of a review that needs so many steps, Arun Patra said: "this process has become way too complex", and of the split plot: "I found it very difficult to follow the flow". The split plot is not accepted as it works now. The review becomes a wizard, designed first, in [issue 81](https://github.com/rensaar/solarlayout-groundmount/issues/81).

Arun Patra's answers, through the DDD session:

| ID  | Date        | Answer                                                                                                                                                       |
| --- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Q72 | 20 Dec 2026 | "Land that touches, or lies within 1 m, is suggested as 1 outer boundary. Land further apart stays separate. The separate pieces stay available by hand."    |
| Q73 | 20 Dec 2026 | "In Salgar, the suggestion is the 1 outer boundary of the villages. The 2 Acre Patch areas are chosen by hand only."                                         |
| Q74 | 20 Dec 2026 | "Order: fix PR #79, Arun retests briefly, it merges. Then the review wizard (#81), designed first. Then auto mode (#80), as the wizard's first step."        |
| Q75 | 20 Dec 2026 | "Land with no boundary drawn around it is not part of the site, and the app does nothing with it. If the user wants it, they draw its boundary in the file." |
| Q76 | 20 Dec 2026 | "Every clean area that is not inside another outline is suggested, whether or not it holds anything."                                                        |

The 1 m in Q72 is the one in Q43. Q72 replaces A41, for plain parcels too, and A42 where parcels hold only points.

Q75 closes O57, on the hatched land south of Boundary 1 in raw Lakhusar. Arun Patra first said: "I think that is legitimate area that we are missing." A check of the file on 20 Dec 2026 found:

- The land is about 123 ha. By the file's legend, about 82 ha is general land, 32 ha is leased and 2.5 ha is SC/ST land. A note on the leased part says "Approx 1/3 (19 acre) part remaining for Lease".
- Only the lines of parcels and of a road enclose it, with gaps of less than 0.5 m. No boundary is drawn around it.
- The line that the legend calls "Phase Boundary" leaves it out, and so does the cleaned file.

It is also decided that the app gets no way to choose land that only parcel lines enclose, in the review wizard or elsewhere.

Q76 changes Q69 and closes O56. A closed line must still hold other areas or lines (A50), so that arrows and small boxes stay out. Arun Patra asked in the retest: "so if KMZ has a clean boundary, perfectly valid, with nothing else inside it, will not be considered by our app as a valid boundary at all?" Of `Bellary.kmz`: "yes, bellary would need to show 3 , right?"

A count on the 14 real public sample files, on the same day, gave 7 files more suggestions: the cleaned Lakhusar file 2, `Kudlugi.kmz` 6, `KORETI.kml` 7, `Kanotiya.kmz`, `Karni-Nagar.kmz` and `Thoombali.kmz` 1 each, where each had none, and `Bellary.kmz` 3 in place of 2. The third is `Bellary PS`, of 37.5 ha. A point in that file is called "Proposed Bellary PS", which does not say what PS means. The other 7 files give the same suggestions as before.

The DDD session narrowed the notice of Q71 and A47 on the same day, after the words on noise: a plot gets no notice when the only thing inside it is 1 point. The point is still left out, and confirming still counts it (Q26).

These changes needed 4 more assumptions, which the DDD session reviewed on 20 Dec 2026:

| ID  | Assumption                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | What would prove it wrong                                                                                          |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| A50 | A closed line is land only when it holds other areas or lines, as Q69 says of an outline. Drawn areas are always land. CAD files also draw arrowheads and the frames of notes as closed lines. In raw Lakhusar, 1 arrowhead of 0.8 ha touches Boundary 2 and would have become a spike on it. The DDD session agreed this on 20 Dec 2026.                                                                                                                                     | A file draws plain parcels as closed lines, and they are not joined.                                               |
| A51 | Land that the outer boundary encloses and no outline covers is filled when it is up to 1 m wide on average, the distance of Q43. The average width is the area over half the length of the edge. A sliver between parcels can be just over 1 m wide in places, and its average width shows that it is a gap in the drawing. Wider land stays a hole, because it was not drawn as part of the land. A filled gap gets no boundary setback around it (Q27, Q30).                | A real excluded parcel has an average width of less than 1 m. A square of up to 2 m, such as 1 around a well, has. |
| A52 | A plot gets no notice when the only thing inside it is 1 point, because that is the label of a parcel. This narrows A47.                                                                                                                                                                                                                                                                                                                                                      | A file holds 1 point in a plot that matters, such as a well, and the user misses it.                               |
| A53 | An obstacle drawn as an area across the boundary, with less than 95% of it inside, joins the land that it touches. The user can still mark the pieces by hand. No sample file has 1.                                                                                                                                                                                                                                                                                          | A real file has a large obstacle area across its boundary.                                                         |
| A54 | When the boundary itself is not clean, or its lines do not close, a clean area drawn in it, such as a pond, stands alone and is suggested (Q76). When the boundary is an area with a defect, the user is led to that defect first. The DDD session accepted this for now on 20 Dec 2026, and [issue 80](https://github.com/rensaar/solarlayout-groundmount/issues/80) answers it in part: auto mode does not suggest such an area when its name stands for an obstacle (A74). | Users accept such an area as a plot by mistake.                                                                    |

The DDD session asked for the width in A51, so that slivers between parcels are filled. `Budharmora.kmz` has 2, of 11.2 m² and 3.5 m². They are wedges, 1.11 m and just over 1.00 m wide at their widest, and 0.95 m and 0.78 m wide on average. The widest point would have kept both, so the average is used, as the DDD session agreed on the same day.

An outline that larger ones cover by 95% together is inside them, and is no part of the boundary (A43). That is how the 2 patches of Salgar, which lie across its villages, are left for the user to choose.

With these rules, the sample files give:

| File                 | Suggested                                                                                                                                                      |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Balaton.kmz`        | 1 outline of 23.4 ha                                                                                                                                           |
| `Solapur.kmz`        | Its 6 plots. P3_A and P3_B lie 4.68 m apart, so they stay 2                                                                                                    |
| `Bellary.kmz`        | 2 outlines of 261.1 and 138.5 ha, 24 m apart                                                                                                                   |
| `Salgar.kmz`         | 1 outer boundary of 6,730 ha, around the 4 villages. The 2 patches and 2,132 parcels are inside                                                                |
| `lakhusar_input.kmz` | 11 outlines: 1,602.7 ha (Boundary 1 of the cleaned file), 1,321.1 ha (its Boundary 2, from the 2 halves), then 9 of at most 4.7 ha. The first 2 lie 16 m apart |
| `Budharmora.kmz`     | 1 outer boundary of 24.5 ha, around the 8 parcels                                                                                                              |
| `Egypt.kmz`          | 1 outline of 36.0 ha                                                                                                                                           |

The other sample files hold separate plots with nothing but points inside, or only points, so they get no suggestion.

### Shapes that a mark passes over

The hand test also showed that marking many shapes at once passed over some of them in silence. The DDD session's answer of 19 Dec 2026 is a rule of the review, not Arun Patra's words: the answer to a mark says how many shapes were passed over, by cause. The causes are those of a mark that a shape cannot take: a point is not a plot, joined points are not an obstacle, and a shape can only be left out (A27, Q29, Q56). A27 stands: a map area takes only the shapes that lie wholly inside it.

The DDD session added 1 rule on 19 Dec 2026, also not in Arun Patra's words: a map area takes only shapes on layers that are switched on. A shape marked as left out is not selected while the map hides the shapes left out, because the user cannot see that it would change.

### The review as steps

Arun Patra agreed the design of the review as steps on 20 Dec 2026, on [issue 81](https://github.com/rensaar/solarlayout-groundmount/issues/81), with the third step named "Questions". The steps are Boundary, Obstacles, Questions and Check. The DDD session passed on the answer:

| ID  | Date        | Answer                                                                                                                                                                                                                                                                   | State   |
| --- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| Q77 | 20 Dec 2026 | The review follows the agreed design. Finished steps can be opened again, and going back resets nothing. Only a change to the boundary means that the obstacles and questions are checked again. Questions appears only when there is one, and Obstacles appears always. | Working |
| Q78 | 20 Dec 2026 | "The import keeps the user's changes in order. Undo reverses the last one, as often as needed. Redo brings back what was undone, until the user makes a new change, which drops what was undone. Both work until the import is confirmed or discarded."                  | Working |

The DDD session gave these rules in the same review. They are not Arun Patra's words:

- **What a change keeps:** only what it touched, before and after, and never a copy of the draft. Raw Lakhusar has 15,672 shapes.
- **Questions from the start:** when the import knows from the start that a match needs an answer, the review shows Questions from the start. A step that appears later surprises the user.
- **A fix finds the outlines again:** "after a fix to an area that may be a boundary, the outlines are found again." This changes A48.
- **Total area:** the draft sends the total area of its plots, worked out as for a revision, with shared land counted once (Q28). While the user chooses shapes by hand, the review shows the area of each shape and no total.
- **Areas of outlines add up:** suggested outlines never share land, because Q72 joins land that touches and none is inside another.
- **Matches on suggestions:** each suggested outline carries its match to the current revision and whether it changed, and a split plot carries all its pieces with their areas.
- **Progress:** the import says what is done and what is left, as facts about the draft and not as the name of a screen.

These rules needed 10 assumptions, which the DDD session agreed on 20 Dec 2026:

| ID  | Assumption                                                                                                                                                                                                                                                                                                                                                                                                                | What would prove it wrong                                                            |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| A55 | The outlines are found again when the user fixes an area that is drawn in the file, or undoes its repair. Plots that the user accepted before stay plots, because the user chose them. This changes A48: marks still change nothing.                                                                                                                                                                                      | People expect an accepted plot to change by itself after a fix.                      |
| A56 | An area may be a boundary when it has an open defect and no mark, and less than 95% of its drawn edge lies inside a suggested outline (A43). Areas inside are ponds or parcels, and wait until the user marks them. An area that can only be left out is listed too, because the user should know that it is missing.                                                                                                     | A real file lists so many such areas that the first step is no longer simple.        |
| A57 | Accepting says which of the suggested outlines are the land. Each other suggested outline is left out, except one whose name stands for an obstacle: it keeps its mark, or stays without one, so that it can still be suggested as an obstacle. The proposed match of one that is left out, if any, is then answered, so nobody is asked about land that they said is not theirs. The exception was added on 20 Dec 2026. | People clear an outline to decide about it later.                                    |
| A58 | After a fix, a larger outline may be suggested around plots that were accepted before. Accepting it replaces the plots made from its parts.                                                                                                                                                                                                                                                                               | People want both the larger plot and the plots inside it.                            |
| A59 | 1 action is 1 change, such as marking 40 shapes at once, or 1 saved fact of an obstacle. An action that changes nothing is not kept, and does not drop what was undone. Undo and Redo work for any member who may change the draft, also after the page was closed.                                                                                                                                                       | People expect Undo to take back only their own changes.                              |
| A60 | An automatic repair was not made by the user, so Undo never reverses it unasked. The user undoes it on the shape, as today (Q66), and can do the same with a choice about a defect made earlier (A29, A40). Either is a change, so Undo and Redo work on it.                                                                                                                                                              | People press Undo at the start and expect the automatic repairs to go.               |
| A61 | Going on from the obstacles says that they are checked. A plot that is added, removed or drawn differently asks for the check again. A new name does not. It does not stop the confirmation, because no obstacle is a valid answer.                                                                                                                                                                                       | Sites are confirmed with obstacles missing, because nobody looked.                   |
| A62 | A question that was answered stays counted as answered for this import, so that the user can look back at it. A missing type is not a question: it belongs to the obstacles. Neither is an open defect in a plot, which the user fixes with the boundary (DDD session, 20 Dec 2026).                                                                                                                                      | People look for a missing type, or for a problem in a plot, among the questions.     |
| A63 | The pieces of a split plot are the area matched with it and the pieces of A35, marked or not. Its area is the whole area of the piece, also land outside the old plot.                                                                                                                                                                                                                                                    | People compare the pieces' areas with the old plot and find that they do not add up. |
| A64 | A draft has no total while a plot has an open defect, because the land of that plot is not known yet.                                                                                                                                                                                                                                                                                                                     | People want a total of the other plots until then.                                   |
| A65 | Marking several shapes as obstacles gives them all 1 type, as 1 change. The agreed design does this: the user chooses a type, then selects the shapes.                                                                                                                                                                                                                                                                    | People expect the type to stay as it was, or undo it apart from the mark.            |
| A66 | 1 location for each defect is enough. A boundary that crosses itself in several places shows the location of the largest loop.                                                                                                                                                                                                                                                                                            | People fix the marked place and do not find the others.                              |

A count on the 14 real public sample files, on 20 Dec 2026, gave no area to fix (A56). `Bijabagri.kml` holds only points, and the plot joined from them crosses itself. It is not an area that the file draws, so it is not listed: the user accepts it or leaves the points out (Q29).

### Heights

Arun Patra decided this on 20 Dec 2026, through the DDD session, for [issue 80](https://github.com/rensaar/solarlayout-groundmount/issues/80). It also settles findings F7 and F10 of the hand test with `Balaton.kmz`.

| ID  | Date        | Answer                                                                                                                                                                                                                           | State   |
| --- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Q79 | 20 Dec 2026 | "Height is needed only for volumetric obstacles, such as trees, buildings, temples and pump rooms, because it is used for shadow analysis. By default every height is 0, and the user gives a height only where it makes sense." | Working |
| Q80 | 20 Dec 2026 | "Water bodies, streams, canals and roads take no height. They only mark where tables cannot be laid."                                                                                                                            | Working |
| Q81 | 20 Dec 2026 | "A transmission line takes no height. Only its voltage matters, because it sets the corridor below the line. Its shadow is too diffuse to matter."                                                                               | Working |

A temple or a pump room is a building or an "other" obstacle (Q16). These answers change B7, where every obstacle has a height, and Q19, where the user gives each obstacle its height. A missing height no longer stops a confirmation. A65 changes with them: a new type clears a height that it does not take.

### Auto mode

Arun Patra decided this on 20 Dec 2026, through the DDD session, for [issue 80](https://github.com/rensaar/solarlayout-groundmount/issues/80), and calls it auto mode:

| ID  | Date        | Answer                                                                                                                                                                                                                                                                                                                                                                                          | State   |
| --- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Q82 | 20 Dec 2026 | "Accepting the auto suggestion takes 2 clicks: 1 for the suggested plots and 1 for the suggested obstacles, each with the rows the user left ticked." This wording, of 20 Dec 2026, replaces the first one of the same day: "The review opens in auto mode: the suggested plots and obstacles, with their types, shown on the map, and 1 Accept button. Choose manually opens the full review." | Working |
| Q83 | 20 Dec 2026 | "Names drive suggestions, on a best-effort basis, from a published word list. Case does not matter, and a number may follow a word, with or without a space."                                                                                                                                                                                                                                   | Working |
| Q84 | 20 Dec 2026 | "Accepting the auto suggestion marks the suggested plots and obstacles, and leaves the rest out. The user has seen it all on the map, so this meets Q71."                                                                                                                                                                                                                                       | Working |
| Q85 | 20 Dec 2026 | "A number after a transmission line word is its voltage in kV, such as TL132."                                                                                                                                                                                                                                                                                                                  | Working |

Q83 replaces "It never guesses from names" in Q69. Arun Patra approved this word list as a start, and more words will come:

| Type              | Words                                                             |
| ----------------- | ----------------------------------------------------------------- |
| Water body        | pond, water, lake, tank                                           |
| Stream            | stream, river, nala, nallah, nalla                                |
| Canal             | canal                                                             |
| Transmission line | tl, ht, ht line, transmission line                                |
| Road              | road, rasta, sadak, path. "Rasta" and "sadak" are Hindi for road. |
| Building          | building, house, room                                             |
| Other             | borewell, borwell, bw, obstruction                                |

These rules needed 9 assumptions, which the DDD session agreed on 20 Dec 2026.

| ID  | Assumption                                                                                                                                                                                                                                                                                                                                                                                                             | What would prove it wrong                                                                                                 |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| A67 | A name stands for a type when it starts with a listed word. After the word comes nothing, a number, a space, a bracket, a hyphen or an underscore, so "pondicherry" is no pond. The longest word wins.                                                                                                                                                                                                                 | Real names put the word last, as in "Old pond", or a plot's name starts with a listed word, as in "Lake View".            |
| A68 | A number from 11 up after a transmission line word is its voltage in kV. A smaller number counts the lines of the file, and the voltage stays not known.                                                                                                                                                                                                                                                               | A file counts more than 10 lines, or names a line below 11 kV.                                                            |
| A69 | An area named as a stream is a water body, because a stream is drawn as a line.                                                                                                                                                                                                                                                                                                                                        | Users change such areas back to a stream.                                                                                 |
| A70 | In a file with only points, points with the same word and running numbers are joined in the order of their numbers. The result is suggested as a boundary when it does not cross itself and its closing edge is no longer than its longest step. A number may be missing, as 39 is in `Bijabagri.kml`, and none may be there twice. Points that form a suggested boundary are not obstacles, whatever they are called. | Walked boundaries come in files with areas or lines too, or such points are separate things, such as borewells in a ring. |
| A71 | A point is never a road, a stream, a canal, a transmission line or a water body, because it shows no length or area. It can be a tree, a building or another obstacle.                                                                                                                                                                                                                                                 | Users mark such points with these types by hand.                                                                          |
| A72 | Auto mode does not suggest an outline smaller than 1% of the largest one, such as a box of a legend. The full review still lists it. The smallest real plot in the sample files is 8% of its largest.                                                                                                                                                                                                                  | A real site has a plot that small.                                                                                        |
| A73 | An obstacle is suggested when it lies inside a plot of the import, crosses its edge, or lies within the largest default setback of it, which is 44.5 m, because only then does it affect the site. A plot that the user clears takes its obstacles with it, and land that the user chose by hand gets suggestions too. Manual choice lists the others.                                                                 | Users add obstacles that lie further away, such as something tall that casts a long shadow.                               |
| A74 | An outline whose name stands for an obstacle is not suggested as land in auto mode. The full review still lists it.                                                                                                                                                                                                                                                                                                    | A site's own name starts with a listed word.                                                                              |
| A75 | Accepting the suggested obstacles also says that the obstacles are checked (A61). Each accept is 1 change, so each has its own undo (A59). Other shapes stay unmarked, so confirming leaves them out (Q26).                                                                                                                                                                                                            | People accept without looking, and obstacles are missing from confirmed sites.                                            |

The rule ran on the 14 real public sample files on 20 Dec 2026. It suggests obstacles in 4 of them: `Solapur.kmz` (17 water bodies and 2 transmission lines), `Balaton.kmz` (2 and 1), `Egypt.kmz` (1, 1 and 1 other) and `Bijabagri.kml` (5 others, in the boundary that its 49 points draw). No name in them gives a voltage.

### Archiving with the project, again

Input: Arun Patra's decision of 22 Dec 2026 that a project is archived first, can be restored, and can then be deleted (Project B1 to B5). Site A12 and Q13 were answered before archiving could be undone. The DDD session suggested the answer below in its [review of pull request 91](https://github.com/rensaar/solarlayout-groundmount/pull/91).

| ID  | Assumption                                                                                                                                                                                                                                     | What would prove it wrong                                       |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| A76 | A site records no state of its own for archiving. It follows its project: read only while the project is archived, as before after a restore, and not found once the project is deleted. The site and its revisions are kept. It replaces A12. | Someone needs to archive a site while its project stays active. |

### Removing a site, and obstacles added by hand

Input: Arun Patra's hand test and decisions of 22 Dec 2026, recorded in the comments on [issue 83](https://github.com/rensaar/solarlayout-groundmount/issues/83) and [issue 90](https://github.com/rensaar/solarlayout-groundmount/issues/90). The DDD session passed them on.

| ID  | Date        | Answer                                                                                                                                                                                                                                                                                                                                                                                                               | State   |
| --- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Q86 | 22 Dec 2026 | A site can be removed from its project. Removing asks first. The old revisions stay in our records. It is refused once a design has been built on that site. "yes, I would agree with your suggestions", and "we can change the workflow later on".                                                                                                                                                                  | Working |
| Q87 | 22 Dec 2026 | People add obstacles by hand to a confirmed site, and remove them, without a file. During the site visit they find "some trees in over there, or there are some obstacles which needs to be taken care of, and that's what they would like to add by hand. Later on". From the hand test: "What is the affordance to delete those obstacles? ... I was not able to find places where I could do this easily."        | Working |
| Q88 | 22 Dec 2026 | When a new land file replaces the site, an obstacle added by hand that falls inside the new land is kept, and the review lists it as "added by hand". One that falls outside is dropped. The user is asked no extra question. "Yeah, that's perfect." With different land, "it is of no use of retaining those earlier obstructions. The land is new."                                                               | Working |
| Q89 | 22 Dec 2026 | An obstacle added by hand has no boxes for latitude and longitude. "latitude, longitude blocks, the boxes are clutter actually. They usually draw it by hand. They know where it is. They would draw it by hand."                                                                                                                                                                                                    | Working |
| Q90 | 22 Dec 2026 | Land changes before a bid is final. "somebody has won a tender, let's say a 50 megawatt", and wants to know "how much the capex should look like". They ask a land aggregator for "tentative land or something like that", and the lease agreements may not be final. Then comes "Sometimes a revised copy of that same land or an entirely different land altogether." "We really need to simplify it on our side." | Working |
| Q91 | 22 Dec 2026 | Users of the earlier app could not find out how to edit a site. "if the user can't figure out how to even do that, I mean, what to do next, what button to click afterward, it becomes a mess." "it really needs to be intuitive without cluttering the UI." "if something requires a big video or big user manual to be able to even use a particular feature, it's pointless".                                     | Working |

What the answers change:

- **Q87 replaces a part of Q36.** A draft from the current revision can now also add, change and remove obstacles. A file stays the only way to add, change or remove a plot.
- **Q86** adds the first way for a site to end. Until now a site could only move on to its next revision.
- **Q91** is about the screens. It changes no rule of the model.

These assumptions follow. A77 to A84 are the DDD session's design. The others are Claude's.

| ID  | Assumption                                                                                                                                                                                                                                                                              | What would prove it wrong                                                                 |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| A77 | A removed site and its revisions are kept, and the project has no current site. The next import makes a new site, with its own ID, at revision 1.                                                                                                                                       | People expect the next import to continue the numbers of the removed site.                |
| A78 | Whoever may change a site may remove it (`site:manage`), so admins and members.                                                                                                                                                                                                         | An organisation wants only admins to remove a site.                                       |
| A79 | A draft that is open when the site is removed is discarded with it. The question before the removal says so.                                                                                                                                                                            | People expect the draft to survive, for example to use its file for the next site.        |
| A80 | An obstacle added by hand is on the new land by the rule for suggested obstacles (A73): inside a plot of the import, across its edge, or within the largest default setback of it.                                                                                                      | People expect only what is strictly inside a plot.                                        |
| A81 | Each obstacle knows whether it came from a file or was added by hand.                                                                                                                                                                                                                   | Nobody needs to tell them apart.                                                          |
| A82 | When the new file also draws an obstacle that was added by hand, the import proposes the 2 as a match, as for any other obstacle (Q39). So it is not there twice.                                                                                                                       | People are asked about many such pairs and find it a burden.                              |
| A83 | The review lists the obstacles added by hand that are kept, each with a way to remove it, and says how many are dropped because they are not on the new land.                                                                                                                           | People find the second count noise.                                                       |
| A84 | Removing an obstacle asks no question first. It changes only the draft, and Undo brings the obstacle back (Q78).                                                                                                                                                                        | People remove obstacles by accident and do not notice before they save.                   |
| A85 | An obstacle's shape can be changed only when it was added by hand. A shape from a file is corrected by a new file, or by removing the obstacle and drawing it again. Its type and facts can be changed in both cases.                                                                   | People want to move or redraw an obstacle that a file drew.                               |
| A86 | What a type can be drawn as by hand: a tree or a building as a point or an area, a water body as an area, a stream, canal or road as a line or an area, a transmission line as a line, and another obstacle as any of the 3. It follows A71. A shape from a file keeps the form it has. | People draw a tree line or a wall as a line, or know only the point where a road crosses. |
| A87 | A line drawn by hand has at least 2 different points. An area has at least 3 different corners and does not cross itself. One that breaks this is refused when it is drawn, and nothing is repaired automatically, because the person who draws it is there to correct it.              | People expect a small mistake to be repaired, as for a file.                              |
| A88 | An obstacle can be added anywhere, also far from the plots.                                                                                                                                                                                                                             | People add obstacles in the wrong place by mistake and do not notice.                     |
| A89 | A new obstacle gets a name from its type and the next free number, such as "Tree 1". The user may change it (Q32).                                                                                                                                                                      | People want to name each one as they draw it.                                             |
| A90 | An obstacle added by hand counts as from the file once the user confirms that a shape in a new file is the same obstacle, because its shape then comes from the file.                                                                                                                   | People expect it to stay marked as added by hand.                                         |
| A91 | The kept and the dropped are worked out again when the plots of the draft change. An obstacle that the user removed stays removed. While the draft has no plot, none is kept or dropped yet.                                                                                            | People expect the list to stay as they first saw it.                                      |
| A92 | Nobody in the organisation can bring back a removed site, and it answers "not found", like a deleted project. The question before the removal says that it cannot be undone.                                                                                                            | People remove a site by mistake and ask for it back.                                      |
| A93 | "A design has been built on that site" means that a design uses any revision of the site, not only the current one.                                                                                                                                                                     | An abandoned design keeps people from removing a site that they no longer need.           |

### Trees: height and canopy

Input: Arun Patra's words by voice on 22 Dec 2026, after seeing the canvas "Managing the site". They are in [issue 83](https://github.com/rensaar/solarlayout-groundmount/issues/83), where the DDD session recorded them.

| ID  | Date        | Answer                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | State   |
| --- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Q92 | 22 Dec 2026 | The canvas is a good enough starting point, and the hand test of the build decides the rest. "Unless I actually try it out by hand. Maybe we will wait till the build is over. Mostly it will be UX and visual design, and the workflow. But I think at this point of time, it is a good enough starting point."                                                                                                                                                                                                                                                                                                                                                                                                                             | Working |
| Q93 | 22 Dec 2026 | A shadow needs an area and a height. For a tree the canopy gives the area. A tree's height starts at 10 m, and the user can change it. "I have seen people carving out an area, where they think that is where the tree stands. It might be very small [...] what would need to happen is that it both needs to have an area and a height, then only the volumetric projection in the z direction can be found out. [...] Shadow analysis cannot be done on a single point. Without knowing the canopy of the tree, so that the canopy is probably what defines the area. And the height determines the height of the tree. We should always have defaults for tree heights, like 10 meter or something, which the user can change by hand." | Working |
| Q94 | 22 Dec 2026 | Later, the design leaves out the ground that is shaded on 21 December. "in the later stages of design, shadow analysis needs to happen on anything that casts a shadow, and that area on the ground, on the 2D ground, needs to be left out. And that shadow analysis happens on 21st, for the day of 21st of December."                                                                                                                                                                                                                                                                                                                                                                                                                     | Working |
| Q95 | 22 Dec 2026 | A tree drawn as a point has a canopy width, which starts at 5 m. "Yeah, 5 meters is okay, which the user can change later on."                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Working |

Q93 replaces a part of Q79: for a tree, the height starts at 10 m and not at 0. For a building or another obstacle, it still starts at 0.

These assumptions follow. A94 to A98 are the DDD session's design. The others are Claude's.

| ID   | Assumption                                                                                                                                                                                                                                                                                                                                                                      | What would prove it wrong                                                             |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| A94  | Both defaults apply to every tree, from a file or by hand. A tree drawn as an area has no canopy width, because its area is the canopy.                                                                                                                                                                                                                                         | People draw an area around several trees, or around the trunk only.                   |
| A95  | A building is drawn by hand as an area only. This changes A86, where it could also be a point. A building that a file draws as a point stays a point.                                                                                                                                                                                                                           | People know where a building stands but not its size, and want to mark it as a point. |
| A96  | A building or another obstacle that is a point or a line takes no height, because it has no area to cast a shadow from. One with an area takes a height, which starts at 0 (Q79).                                                                                                                                                                                               | People need the height of a thin thing, such as a mast or a wall, for its shadow.     |
| A97  | For the shadow, a tree that is a point is a round shape as wide as its canopy, up to its height.                                                                                                                                                                                                                                                                                | The shadow of real trees differs so much that tables are placed in shade.             |
| A98  | Site holds the height and the canopy width as facts. The shadow belongs to the design, in a later phase, and is not modelled here.                                                                                                                                                                                                                                              | Someone needs to see the shadow before a design exists.                               |
| A99  | A new type starts with its own defaults, also when both types take a height: a building of 6 m that becomes a tree starts at 10 m. When a shape drawn by hand is drawn again in another form, a fact that it no longer takes is cleared, a fact that it now takes starts at its default, and the others stay. This changes A65, where a height stayed when both types take one. | People lose a height that they gave, and do not notice.                               |
| A100 | Replaced by A102 on 22 Dec 2026. It said that a tree that a file draws as a line has a height, no canopy width and no shadow.                                                                                                                                                                                                                                                   | Arun Patra has never seen a row of trees drawn as a line in a land file (Q97).        |
| A101 | Replaced by A103 on 22 Dec 2026. It said that the canopy width changes no rule yet, and that the preview does not leave out the canopy.                                                                                                                                                                                                                                         | Nothing should be under a canopy (Q98).                                               |

### Trees: rows, the canopy and the buildable area

Input: Arun Patra's words by voice on 22 Dec 2026, on [pull request 97](https://github.com/rensaar/solarlayout-groundmount/pull/97) at commit 3837d11. They are in [issue 83](https://github.com/rensaar/solarlayout-groundmount/issues/83), where the DDD session recorded them.

| ID  | Date        | Answer                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | State   |
| --- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Q96 | 22 Dec 2026 | He accepts the diagrams, and leaves their detailed review to the DDD session. "the diagrams are probably still okay. I will leave it to your good decision to review it because they deal with design."                                                                                                                                                                                                                                                                                                           | Working |
| Q97 | 22 Dec 2026 | Rows of trees drawn as a line are out of scope. "The rows of trees is probably an advanced use case. We should probably just get rid of it right now. So the rows of trees drawn as a line in a land file, no, I have never seen anybody doing that. In any case, they can always put trees as they need."                                                                                                                                                                                                        | Working |
| Q98 | 22 Dec 2026 | The ground under a tree's canopy is not buildable, so the preview leaves it out. "nothing should be under the canopy. [...] So yes, a canopy is very small. Let's say 5 meter wide, which people can change. [...] If it's a big banyan tree, maybe they will change the canopy, but it is perfectly fine. To that canopy area to be removed from the buildable area. I would think that is a fair assumption."                                                                                                   | Working |
| Q99 | 22 Dec 2026 | The final buildable area is known only after the shadow analysis. A transmission line's shadow does not count (as in Q81). "the buildable area is something which gets decided finally, can be decided finally only after shadow analysis. Because it would have to um, figure out what is the left out area because of the shadow analysis that was done on objects which have a height. Of course, TL does not count because TL casts no shadows for our purposes. It casts shadows, but we don't consider it." | Working |

These assumptions follow. They are the DDD session's design. The DDD session also agreed A99, and that a tree already in a site at a height of 0 keeps it. A104 is Claude's: Arun Patra agreed to its action in the Site import diagram on 22 Dec 2026. A105 is the DDD session's.

| ID   | Assumption                                                                                                                                                                                                                                                                                 | What would prove it wrong                                                                 |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| A102 | A tree is a point or an area, never a line, from a file or by hand. This replaces A100 and extends A71, which says what a point never is.                                                                                                                                                  | Land files draw rows of trees as lines.                                                   |
| A103 | The preview leaves out the ground under the canopy of a tree that is a point: half the canopy width around the point, plus the setback. The canopy width changes no other rule: such a tree is on the new land (A80), or near a plot (A73), by the place of the point. This replaces A101. | People expect a tree outside a plot to count as near because its canopy reaches the plot. |
| A104 | An obstacle removed in a draft can be brought back on its own until the import is confirmed, whatever changed after it.                                                                                                                                                                    | People use only the general Undo.                                                         |
| A105 | A removal is refused when a draft is open that the question before it did not name, such as one that a colleague started a moment ago.                                                                                                                                                     | People want the site removed whatever is open.                                            |

### Matches that the import takes, and 1 step for a corrected file

Input: the test pass of Arun Patra on 23 Dec 2026, in [issue 145](https://github.com/rensaar/solarlayout-groundmount/issues/145), where the DDD session recorded it, and the DDD session's messages D-46 and D-47 of the same day.

| ID   | Date        | Answer                                                                                                                                                                                                                      | State   |
| ---- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Q100 | 23 Dec 2026 | The user does 1 thing at a time and sees only what that needs. The complexity is on our side. How a new file is matched with the site is left to the DDD session's judgement. This is the record in issue 145, not a quote. | Working |

The DDD session decided A106 to A111 and A113 on that day, and agreed A112 and A114 to A116, which Claude suggested. They are its design, not the domain expert's words. A117 to A119 are Claude's, and the DDD session agreed them in its message D-49 of the same day. A120 is Claude's, and waits for its answer.

| ID   | Assumption                                                                                                                                                                                                                                                                                                                                                                                                   | What would prove it wrong                                                                             |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| A106 | The import takes each clear match itself, by the limits of today: at least half of the area (Q65), or within 10 m (Q39). For a plot, the shapes to choose from are the single areas and the suggested outlines, joined ones too. The likeliest wins: the one with the largest shared area, divided by the area that the 2 cover together. No match waits for an answer, and no match stops the confirmation. | A wrong match is confirmed unseen, and an obstacle keeps the type, height or voltage of another one.  |
| A107 | The user can change a match in the last step: choose another shape, or say that the shape is new. That is 1 change for Undo.                                                                                                                                                                                                                                                                                 | People look for the change earlier, or change many matches in 1 import.                               |
| A108 | The last step tells which matches the import took, by name, with what changed: the shape, the name or the facts. For a plot whose shape changed, that is the old and the new area.                                                                                                                                                                                                                           | People cannot tell from the areas whether it is the same plot.                                        |
| A109 | When no plot of the new file matches a plot of the current revision, the import says that it is different land. It then keeps the steps of a first import, because each plot in it is a new choice.                                                                                                                                                                                                          | A corrected file often matches no plot, for example because the boundary moved by more than half.     |
| A110 | An obstacle added by hand that the new file also draws is matched in the same way. The rule for what is kept or left out (A80) does not change.                                                                                                                                                                                                                                                              | People expect the obstacle added by hand to win over the file.                                        |
| A111 | A corrected land file has 1 step, the check. The import takes the plots and obstacles that it suggests (Q82), and the user can leave out each one there.                                                                                                                                                                                                                                                     | A file draws much that the user left out last time, and people leave it out again with each new file. |
| A112 | A split plot is matched last, and only when no single area and no outline matches it. The largest piece takes the plot's ID when the pieces together cover at least half (Q67). The user can choose another piece.                                                                                                                                                                                           | People expect to be asked which piece is the plot.                                                    |
| A113 | An outline and an area inside it are never both taken. So a plot that was joined from areas is matched with the joined outline, and 2 plots that only touch are matched with their own areas and keep their IDs (Q72, A58). When an area of an outline is matched, the other areas that it is joined from become plots of their own.                                                                         | A file draws the same land both ways, and the other way was meant.                                    |
| A114 | A shape that loses its match is new: the user said so, or chose another shape. It takes the name that the file gives it. An obstacle takes the type that its name stands for (A67), or has none yet, and then needs one. No fact of the old plot or obstacle stays on it. The import takes no other match for that plot or obstacle, also not after a fix.                                                   | People expect a new obstacle to keep the type of the one it was matched with.                         |
| A115 | What the import takes when the draft starts is not a change of the user's, so Undo does not reach it, as for an automatic repair (A60). The user leaves the shape out, or changes the match, and can undo that.                                                                                                                                                                                              | People press Undo at the start and expect the suggested plots to go.                                  |
| A116 | Whether it is different land is settled when the draft starts, and stays so for that draft. A later fix or a changed match does not move the user to other steps.                                                                                                                                                                                                                                            | People fix a broken boundary, which then matches, and expect the shorter way.                         |
| A117 | The other areas of an outline become plots of their own only when the plots that are matched inside it cover at least half of it. Otherwise they stay without a mark, and the check says so. When a site is 1 of 232 parcels that touch, the other 231 were left out on purpose.                                                                                                                             | People expect new parcels beside a small site to be added.                                            |
| A118 | An obstacle drawn as an area is matched by the same measure as a plot. By the overlap alone, a parcel that covers a whole pond would win over the pond drawn a little smaller.                                                                                                                                                                                                                               | The likeliest area is often not the obstacle.                                                         |
| A119 | A fix to an area is matched again with the outlines that it changes. A part that comes back into a joined plot does not become a plot beside it. This belongs to the change that fixes it, so 1 Undo takes back both.                                                                                                                                                                                        | People fix a part and expect it to stay apart from the plot.                                          |
| A120 | When an outline and an area inside it are both identical to plots of the current revision, both are taken. The site already has 1 plot inside the other, and the same file must change nothing.                                                                                                                                                                                                              | People see the inner plot as a mistake that a new file should put right.                              |

What this changes in earlier answers and assumptions. The earlier rows stay as they were recorded.

| ID       | What changes                                                                                                                             | What stays                                                                                       |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Q24      | The user no longer confirms each match or marks a shape as new before confirming.                                                        | A plot's ID means the land. A corrected plot keeps its ID. An identical shape matches by itself. |
| Q31      | The largest piece takes the ID, and is not only proposed.                                                                                | An ID goes to at most 1 plot, the user can change it, and the other piece is new.                |
| Q39      | The nearest shape is taken, and not only proposed.                                                                                       | Like with like, within 10 m, and the type comes from the matched obstacle.                       |
| Q46, A62 | A match to answer is no longer a blocker or a question.                                                                                  | An open defect in an obstacle is still a question.                                               |
| Q65, Q67 | A shape that covers at least half is taken, and not only proposed. Of several, the likeliest wins, not the one with the largest overlap. | Both limits, and that the user can choose any shape that can be chosen.                          |
| Q68, Q82 | For a corrected file, the import marks the suggested plots and obstacles itself, without the 2 accepts.                                  | For a first import, and for different land, the user accepts them.                               |
| A57      | For a corrected file, nobody accepts the outlines, so no other outline is left out by that.                                              | An accept works as before.                                                                       |
| A82      | The match with an obstacle added by hand is taken, and not only proposed.                                                                | It is not there twice.                                                                           |

## Open questions

Arun Patra owns every question here. "When" says which phase needs the answer.

| ID  | Question                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Why it matters                                                                | When                                                  |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------- |
| O2  | Does contour belong to the Site context or to Terrain?                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Who imports a survey, and the context map                                     | Parked: phase 6, Terrain                              |
| O6  | What happens when a boundary change leaves land that the contour does not cover?                                                                                                                                                                                                                                                                                                                                                                                                                                        | Follows from Q2                                                               | Parked: phase 6, Terrain                              |
| O1  | Requirement on the design context, for setbacks and crossings. A setback belongs to the design, and an override changes that design only. Whether a cable may cross an obstacle, and how, is decided per design. Cables may cross between plots, and 1 plant's electrical design spans plots. Site gives the defaults per obstacle type. The starting crossing defaults are with Q15. Moving a design to a newer site revision is the user's choice, with an impact report that flags and never deletes or moves (Q25). | Site must supply each obstacle's type and, for a line, its voltage            | Parked: phase 7, Detailed Design                      |
| O3  | Is the grid substation a separate model with its own versions (A1)? `Bellary.kmz` draws a substation area of 37.6 ha (B25), which phase 5 leaves out.                                                                                                                                                                                                                                                                                                                                                                   | What a design pins                                                            | Parked: no phase yet                                  |
| O16 | What must the model not rule out for wind and BESS?                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | The platform is meant to grow into both                                       | Last, as 1 check                                      |
| O19 | Do pre-bid and detailed design stay 2 contexts (ADR 016, B15)?                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Not a Site decision                                                           | Parked: pre-bid is a backlog (B16, Q14). Outside Site |
| O21 | Do rules run in the backend only, or also in the browser through Kotlin Multiplatform?                                                                                                                                                                                                                                                                                                                                                                                                                                  | Not a Site decision                                                           | Outside Site                                          |
| O23 | Does Plant Sizing report a land shortfall without stopping the work (A3)?                                                                                                                                                                                                                                                                                                                                                                                                                                               | Not a Site decision                                                           | Outside Site                                          |
| O46 | For Equipment Catalog: its revisions are entities inside `EquipmentItem`. A design will pin 1, so does a revision become its own aggregate, as it did in Site?                                                                                                                                                                                                                                                                                                                                                          | Not a Site decision. Recorded here until Equipment Catalog has its own folder | Outside Site. Phase 7                                 |
| O53 | A KML file can hold a recorded GPS track (`gx:Track`), which none of the 22 sample files has. It is listed as not shown. Is it to be read as a line?                                                                                                                                                                                                                                                                                                                                                                    | A user who walked a boundary with a GPS may have only this in the file.       | When a real file has one                              |

### Closed questions

| ID  | Question                                                                                               | Closed by                                                 |
| --- | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------- |
| O4  | The site's identity and sites per project                                                              | Q6                                                        |
| O54 | The reason for an "other" defect                                                                       | Q50                                                       |
| O5  | What makes a new site revision                                                                         | Q13 (A8)                                                  |
| O7  | Whether plots and obstacles keep their identity                                                        | Q13 (A9)                                                  |
| O8  | Whether a site can have no plot. The plant boundary and the table area belong to the design (B11, Q3). | Q7                                                        |
| O9  | Which obstacle facts belong to Site                                                                    | Q8                                                        |
| O10 | Formats and defects. Details continue in O28 to O30.                                                   | Q10                                                       |
| O11 | Coordinates and measurement                                                                            | Q11                                                       |
| O12 | Source, accuracy and survey date                                                                       | Q13 (A10)                                                 |
| O13 | Plot, obstacle, contour, site revision                                                                 | Q12                                                       |
| O14 | First design consumer                                                                                  | Q3                                                        |
| O15 | Who sees the location                                                                                  | Q13 (A11)                                                 |
| O17 | Thin slice. Who checks it continues in O31.                                                            | Q5                                                        |
| O18 | Archiving with the project                                                                             | Q13 (A12)                                                 |
| O20 | Whether contracted capacity is on the Project or the Contract                                          | Project B8: on the contract, which is part of the project |
| O22 | An obstacle belongs to the site                                                                        | Q8                                                        |
| O24 | Right-of-way                                                                                           | Q9                                                        |
| O25 | Time zone                                                                                              | Q13 (A13)                                                 |
| O26 | Default setbacks. Other voltages and drawn lines continue in O32 and O33.                              | Q15                                                       |
| O27 | Obstacle types                                                                                         | Q16                                                       |
| O28 | What a KML file shows                                                                                  | Q17                                                       |
| O29 | Automatic repairs and gaps                                                                             | Q18                                                       |
| O30 | What the user can do in review                                                                         | Q19                                                       |
| O31 | Who checks the thin slice                                                                              | Q20                                                       |
| O55 | The reason for an outer boundary that encloses no area                                                 | Q53                                                       |
| O56 | Whether an area that stands alone and holds only points is suggested                                   | Q76                                                       |
| O57 | Whether hatched land with no boundary drawn around it belongs to the site                              | Q75                                                       |
| O58 | Whether points in running order are suggested as a boundary                                            | Q83, A70                                                  |
| O59 | Whether the small boxes of a drawing are suggested                                                     | A72                                                       |
| O32 | A voltage that is not in the table. AC and DC continue in O43.                                         | Q22                                                       |
| O33 | A road, stream or canal drawn as a line                                                                | Q23                                                       |
| O34 | Whether a corrected plot keeps its ID. Splits and merges continue in O40.                              | Q24                                                       |
| O35 | Marking a file with thousands of shapes                                                                | Q26                                                       |
| O36 | The setback along an edge that 2 plots share                                                           | Q27                                                       |
| O37 | Plots that overlap                                                                                     | Q28                                                       |
| O38 | A file with survey points only                                                                         | Q29                                                       |
| O39 | A plot with a hole                                                                                     | Q30                                                       |
| O40 | IDs when plots split or merge                                                                          | Q31                                                       |
| O41 | Names of plots and obstacles. Changing 1 later continues in O45.                                       | Q32                                                       |
| O42 | A boundary that crosses itself                                                                         | Q33                                                       |
| O43 | AC or DC                                                                                               | Q34                                                       |
| O44 | A voltage that is not known. Giving it later continues in O45.                                         | Q35                                                       |
| O45 | Changing a name or an obstacle's facts after the site is confirmed                                     | Q36                                                       |
| O47 | What an identical shape starts as, on importing again                                                  | Q38                                                       |
| O48 | How a corrected obstacle is matched, when a shape from a file has no type                              | Q39                                                       |
| O49 | When a line is checked for a gap                                                                       | Q40                                                       |
| O50 | What the user can do with an open defect                                                               | Q41                                                       |
| O51 | When accuracy and survey date are given                                                                | Q42                                                       |
| O52 | The site's perimeter, when plots lie within 1 m                                                        | Q43                                                       |

## Agreed

| Date        | What was agreed                                                                                                                                                                                                                                                                                                                                                                              | By         |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| 17 Dec 2026 | Q1b: a setback belongs to the design, not to the site, and an override changes that design only. [Pull request 22](https://github.com/rensaar/solarlayout-groundmount/pull/22).                                                                                                                                                                                                              | Arun Patra |
| 17 Dec 2026 | The Site model at commit 4ab9653, all of it: "I agree the model, all of it." It covers the 9 diagrams in model.md, lifecycle.md and sequences.md, with their rules, and the glossary. [Pull request 22](https://github.com/rensaar/solarlayout-groundmount/pull/22).                                                                                                                         | Arun Patra |
| 17 Dec 2026 | The 4 diagrams that changed for Q38 to Q44, at commit 22938e4: "I agree the 4 diagrams". They are Site and Site import in model.md, and the first 2 flows in sequences.md. [Pull request 29](https://github.com/rensaar/solarlayout-groundmount/pull/29).                                                                                                                                    | Arun Patra |
| 18 Dec 2026 | The Site import diagram in model.md, at commit 4798a95, where "use" became "mark": "I agree the diagram". [Pull request 30](https://github.com/rensaar/solarlayout-groundmount/pull/30).                                                                                                                                                                                                     | Arun Patra |
| 18 Dec 2026 | The Site import diagram in model.md and its 4 new rules on readiness (Q46 to Q48, A36), at commit 4ff3fcd, with the fix that gives each kind with its count: "Arun Patra agrees the Site import diagram and its 4 new rules", in the DDD review. [Pull request 34](https://github.com/rensaar/solarlayout-groundmount/pull/34#issuecomment-7824768940).                                      |
| 18 Dec 2026 | The Site import diagram in model.md again, with the reason on an "other" defect (Q50), after the fix that cites Q50 as the rule's source: "Arun Patra agrees the Site import diagram again, 18 Dec 2026, with the reason on the defect", in the DDD review. [Pull request 35](https://github.com/rensaar/solarlayout-groundmount/pull/35).                                                   |
| 18 Dec 2026 | The Site and Site import diagrams in model.md, at commit 7242dd6, with `ObstacleFacts`, `Change` and `SplitPlot` drawn: "Arun Patra agrees the Site and Site import diagrams again, 18 Dec 2026, with ObstacleFacts, Change and SplitPlot drawn", in the DDD review. [Pull request 50](https://github.com/rensaar/solarlayout-groundmount/pull/50).                                          | Arun Patra |
| 19 Dec 2026 | The Site import diagram in lifecycle.md, at commit 9e7ea2e, with the note that a draft starts only when the project has no other open draft (Q58): "Arun agrees the Site import lifecycle diagram again, with the note that a draft starts only when the project has no other open draft", in the DDD review. [Pull request 62](https://github.com/rensaar/solarlayout-groundmount/pull/62). | Arun Patra |
| 19 Dec 2026 | The Site diagram in model.md, with 1 more line on Obstacle, "derived area in m² or length in m", as Plot already shows its derived area and perimeter (Q64). Agreed in the DDD review of [pull request 73](https://github.com/rensaar/solarlayout-groundmount/pull/73).                                                                                                                      | Arun Patra |
| 20 Dec 2026 | The Site import diagram in model.md, with the suggested outlines (Q68 to Q76) and the defect state undone (Q66). Agreed after the hand test, in [pull request 79](https://github.com/rensaar/solarlayout-groundmount/pull/79).                                                                                                                                                               | Arun Patra |
| 20 Dec 2026 | The Site import lifecycle in lifecycle.md, with the suggested outlines. Agreed after the hand test, in [pull request 79](https://github.com/rensaar/solarlayout-groundmount/pull/79).                                                                                                                                                                                                        | Arun Patra |
| 20 Dec 2026 | The flow "Import a KMZ and create the site" in sequences.md, with the suggested outlines. Agreed after the hand test, in [pull request 79](https://github.com/rensaar/solarlayout-groundmount/pull/79).                                                                                                                                                                                      | Arun Patra |
| 20 Dec 2026 | The Site import diagram in model.md, with Undo and Redo (Q78), the obstacles checked, the area of the plots, the progress, and the pieces of a split plot with their areas. Agreed in the DDD review of [pull request 84](https://github.com/rensaar/solarlayout-groundmount/pull/84).                                                                                                       | Arun Patra |
| 20 Dec 2026 | The new diagram "What the user did, and what is left" in model.md. Agreed in the DDD review of [pull request 84](https://github.com/rensaar/solarlayout-groundmount/pull/84).                                                                                                                                                                                                                | Arun Patra |
| 20 Dec 2026 | The Site import lifecycle in lifecycle.md, with Undo, Redo and the obstacles checked. Agreed in the DDD review of [pull request 84](https://github.com/rensaar/solarlayout-groundmount/pull/84).                                                                                                                                                                                             | Arun Patra |
| 20 Dec 2026 | The flow "Import a KMZ and create the site" in sequences.md, with Undo, Redo and the outlines found again after a fix. Agreed in the DDD review of [pull request 84](https://github.com/rensaar/solarlayout-groundmount/pull/84).                                                                                                                                                            | Arun Patra |
| 20 Dec 2026 | The flow "Import again while a design uses the site" in sequences.md, with the choice of the piece that keeps the ID of a split plot. Agreed in the DDD review of [pull request 84](https://github.com/rensaar/solarlayout-groundmount/pull/84).                                                                                                                                             | Arun Patra |
| 20 Dec 2026 | The Site import diagram in model.md and the flow "Import a KMZ and create the site" in sequences.md, without leaving out the rest inside a plot. Confirming leaves out each shape that is not marked (Q26). Agreed in the DDD review of [pull request 84](https://github.com/rensaar/solarlayout-groundmount/pull/84).                                                                       |
| 20 Dec 2026 | The diagram "What the user did, and what is left" in model.md, with the plots to fix. Agreed in the DDD review of [pull request 84](https://github.com/rensaar/solarlayout-groundmount/pull/84).                                                                                                                                                                                             |
| 20 Dec 2026 | The Site import diagram in model.md, with 1 more line on Defect, "location [0..1]" (A66). Agreed in the DDD review of [pull request 84](https://github.com/rensaar/solarlayout-groundmount/pull/84).                                                                                                                                                                                         |
| 20 Dec 2026 | The Site diagram in model.md, with an obstacle's height optional (Q79 to Q81). Agreed in the DDD review in [pull request 85](https://github.com/rensaar/solarlayout-groundmount/pull/85).                                                                                                                                                                                                    | Arun Patra |
| 20 Dec 2026 | The diagram "What the user did, and what is left" in model.md, with the obstacles without a type, and the plots to fix by place. Agreed in the DDD review in [pull request 85](https://github.com/rensaar/solarlayout-groundmount/pull/85).                                                                                                                                                  | Arun Patra |
| 20 Dec 2026 | The Site import diagram in model.md, with auto mode: `acceptSuggestion()`, `SiteSuggestions`, `SiteSuggestion`, `SuggestedObstacle` and `ObstacleWords` (Q82 to Q85). Agreed in the DDD review in [pull request 85](https://github.com/rensaar/solarlayout-groundmount/pull/85).                                                                                                             | Arun Patra |
| 20 Dec 2026 | The Site import diagram in model.md, changed for 2 accepts: `acceptObstacles()` in place of `acceptSuggestion()`. It follows the revised Q82. Agreed in the DDD review in [pull request 85](https://github.com/rensaar/solarlayout-groundmount/pull/85).                                                                                                                                     | Arun Patra |
| 20 Dec 2026 | The diagram "What the user did, and what is left" in model.md, changed for 2 accepts: "plots suggested" and "obstacles suggested". It follows the revised Q82. Agreed in the DDD review in [pull request 85](https://github.com/rensaar/solarlayout-groundmount/pull/85).                                                                                                                    | Arun Patra |
| 22 Dec 2026 | The Site and Site import diagrams in model.md and lifecycle.md, with a site that can be removed, obstacles added by hand, and the canopy width of a tree. Arun Patra accepted the diagrams and left the detailed review to the DDD session (Q96), in [pull request 97](https://github.com/rensaar/solarlayout-groundmount/pull/97).                                                          | Arun Patra |
| 22 Dec 2026 | The flows "Import again while a design uses the site", "Add and remove obstacles without a file" and "Remove a site" in sequences.md. Arun Patra accepted the diagrams and left the detailed review to the DDD session (Q96), in [pull request 97](https://github.com/rensaar/solarlayout-groundmount/pull/97).                                                                              | Arun Patra |
