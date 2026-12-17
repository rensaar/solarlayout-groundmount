# Site: model

The aggregates of the Site context, what they hold and the rules they keep. The words come from [glossary.md](glossary.md); the reasons come from [interview.md](interview.md). It covers what phase 5 needs.

## Site

Status: Proposed

```mermaid
classDiagram
  direction TB
  namespace SiteContext {
    class Site {
      <<aggregate root>>
      SiteId id
      current revision number
      revise(plots, obstacles, source) SiteRevision
    }
    class SiteRevision {
      <<aggregate root>>
      SiteId and number
      centroid
      time zone
      derived area in m²
      derived perimeter in m
      derived plot count
    }
    class Plot {
      <<entity>>
      PlotId id
      closed boundary
      derived area in m²
      derived perimeter in m
    }
    class Obstacle {
      <<entity>>
      ObstacleId id
      shape
      height in m
    }
    class ObstacleType {
      <<value object>>
      kind
      line voltage in V [0..1]
    }
    class Source {
      <<value object>>
      upload date
      uploaded by
      coordinate system
      accuracy [0..1]
      survey date [0..1]
    }
    class OriginalFile {
      <<value object>>
      name
      checksum
      size in bytes
      type
    }
  }
  namespace ProjectContext {
    class Project {
      <<external>>
      ProjectId id
    }
  }
  Site ..> Project : by id
  SiteRevision ..> Site : by id
  SiteRevision "1" *-- "1..*" Plot : contains
  SiteRevision "1" *-- "0..*" Obstacle : contains
  SiteRevision --> "1" Source : came from
  Source --> "0..1" OriginalFile : keeps
  Obstacle --> "1" ObstacleType : is of
```

| Rule (invariant)                                                                                              | Comes from                     |
| ------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| A site belongs to 1 project, and has its own ID.                                                              | Domain expert (Q6)             |
| A project has at most 1 site. This is 1 rule, checked when a site is added, and it can be relaxed later.      | Domain expert (Q6)             |
| A site starts at revision 1, and its next revision is its current number plus 1.                              | DDD review; domain expert (B4) |
| A change to plots or obstacles makes the next site revision. A site revision never changes.                   | Domain expert (B4, Q13)        |
| A site revision has at least 1 plot.                                                                          | Domain expert (Q7)             |
| A plot is 1 closed, valid boundary. Plots may be disjoint and far apart.                                      | Domain expert (B6, B12)        |
| An obstacle belongs to the site, not to a plot, because 1 transmission line or canal can cross several plots. | Domain expert (Q8)             |
| An obstacle has exactly 1 type: tree, building, water body, stream, canal, road, transmission line or other.  | Domain expert (Q8, Q16)        |
| A transmission line has a voltage. No other type has one.                                                     | Domain expert (Q8)             |
| An obstacle's height is 0 for a surface, and above 0 for something that casts a shadow.                       | Domain expert (B7)             |
| A plot or an obstacle that does not change keeps its ID in the next revision.                                 | Domain expert (Q13, A9)        |
| Positions are in WGS 84. Area and perimeter are measured on the ground.                                       | Domain expert (Q11)            |
| The centroid drives pitch and tilt, and gives the time zone.                                                  | Domain expert (B14, Q13)       |
| No rule depends on the source. It is information only.                                                        | Domain expert (Q7)             |
| An imported file is kept as it was uploaded.                                                                  | Architecture, "Files"          |
| A site holds no setback, no crossing rule and no choice of plots.                                             | Domain expert (Q1b, Q8, B11)   |

- **Identity:** `SiteId` (`site_`). A site revision is named by its `SiteId` and its number, so it has no ID of its own.
- **Consistency boundary:** 2 small aggregates. Site decides which number comes next. A site revision holds the land, and is loaded without the others. Contour is outside both (Q2).
- **At most 1 site per project:** the rule spans sites, so no single site can check it. It sits in 1 domain policy, used when a site is added, with a guard in the database against 2 confirmations at the same moment.
- **Original file:** optional in the model, because drawing by hand has none. Each import in phase 5 has one.
- **References:** the project, by ID.
- **Events:** none is proposed. No other context listens to Site in phase 5.
- **Concurrency:** the version behind the API's ETag (ADR 031) is not the revision number, and is not part of this model.

## Site import

Status: Proposed

```mermaid
classDiagram
  direction TB
  namespace SiteContext {
    class SiteImport {
      <<aggregate root>>
      SiteImportId id
      revision it started from [0..1]
      contents not shown
      changesAgainst(revision)
      resolve(shape, choice)
      confirm()
      discard()
    }
    class DraftShape {
      <<entity>>
      name and folder in the file
      shape as uploaded
      shape as repaired [0..1]
      use: plot, obstacle or left out
      height in m [0..1]
    }
    class Defect {
      <<value object>>
      kind
      repaired or open
    }
    class ObstacleType {
      <<value object>>
    }
    class Source {
      <<value object>>
    }
    class Site {
      <<aggregate root>>
      SiteId id
    }
  }
  namespace ProjectContext {
    class Project {
      <<external>>
      ProjectId id
    }
  }
  SiteImport ..> Project : by id
  SiteImport ..> Site : by id, once it exists
  SiteImport "1" *-- "1..*" DraftShape : holds
  DraftShape --> "0..*" Defect : has
  DraftShape --> "0..1" ObstacleType : is of, when an obstacle
  SiteImport --> "1" Source : came from
```

| Rule (invariant)                                                                                                                                          | Comes from                                           |
| --------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| An import is a draft until the user confirms it. Nothing in a draft is part of the site.                                                                  | Architecture, "Core domain model"                    |
| The user sees every point, line and area as it was uploaded, with its name and folder, and with its defects marked.                                       | Domain expert (Q10, Q17)                             |
| Image overlays, 3D models and links to other files are listed as not shown. A link is never followed.                                                     | Domain expert (Q17)                                  |
| A gap of up to 100 m in a boundary is closed automatically. Each automatic repair is shown, and the user can undo it.                                     | Domain expert (Q10, Q18)                             |
| A gap over 100 m, or an ambiguous defect, stays open until the user resolves it.                                                                          | Domain expert (Q10, Q18)                             |
| The user marks each shape as plot, obstacle or left out, and gives an obstacle its type, its height and, for a line, its voltage.                         | Domain expert (Q19)                                  |
| Corners do not move in phase 5.                                                                                                                           | Domain expert (Q19)                                  |
| A file that cannot be read, or that holds no usable shape, is rejected and makes no draft.                                                                | Domain expert (Q10)                                  |
| A draft cannot be confirmed while a defect is open in a shape that is used, while a shape is not marked, while an obstacle lacks a fact, or with no plot. | Proposed, from B12, Q7 and Q19                       |
| When the project has a site, the review shows which plots and obstacles are added, removed or unchanged against the current revision.                     | DDD review, so that A9 can be checked                |
| An unchanged obstacle starts with the type, height and voltage it has in the current revision.                                                            | Proposed, so that the user does not enter them again |
| Confirming a draft makes 1 site revision, however many shapes it changes.                                                                                 | Domain expert (Q13, A8)                              |
| A draft that started from an older revision than the current one cannot be confirmed.                                                                     | Proposed, on the pattern of ADR 031                  |

- **Identity:** `SiteImportId` (`simp_`), from the architecture.
- **Consistency boundary:** 1 import with its draft shapes. Confirming changes the import, the site and its new revision in 1 transaction. This is the only exception to 1 aggregate per transaction: the user waits for the result, and all 3 belong to this context.
- **Method of sourcing:** KML and KMZ in phase 5. DXF, drawing by hand and DWG are in the backlog (Q21, [ADR 038](../../adr/038-site-import-takes-kml-and-kmz-first.md)) and end in the same draft, so Site does not change.
- **Open:** which shape counts as unchanged (O34).

## Default setbacks and the buildable-area preview

Status: Proposed

```mermaid
classDiagram
  direction LR
  namespace SiteContext {
    class SetbackRules {
      <<domain policy>>
      defaultFor(obstacle type) distance
      defaultForPlotBoundary() distance
    }
    class DefaultSetback {
      <<value object>>
      applies to
      line voltage in V [0..1]
      distance in m
    }
    class SiteRevision {
      <<aggregate root>>
      SiteId and number
    }
    class ObstacleType {
      <<value object>>
      kind
      line voltage in V [0..1]
    }
    class BuildableAreaPreview {
      <<read model>>
      area in m²
      shapes
    }
  }
  SetbackRules ..> ObstacleType : reads
  SetbackRules --> "1..*" DefaultSetback : looks up
  BuildableAreaPreview ..> SiteRevision : of 1 revision
  BuildableAreaPreview ..> SetbackRules : applies the defaults
```

| Rule (invariant)                                                                                                                          | Comes from                                    |
| ----------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| The system always has a default setback. It depends on the obstacle's type, and for a line on its voltage.                                | Domain expert (Q1)                            |
| A line's default setback comes from its right-of-way: half the width, measured from the centreline. It is not a strip stored on the site. | Domain expert (Q9, Q15)                       |
| The default distances are seed data, not constants.                                                                                       | Domain expert (Q15)                           |
| The preview uses default setbacks only. It is not stored, and it is not a design.                                                         | Domain expert (Q5)                            |
| The preview is the land inside the plots, less the setback from each boundary and each obstacle with its setback.                         | Proposed. The boundary setback is A6 and Q15. |

- **The distances** are in [interview.md](interview.md#default-setbacks-q15), with their sources.
- **Where they live:** Detailed Design needs these defaults too, so they may move in phase 7.
- **Changed defaults:** the preview is not stored, so it follows the table as soon as the table changes.
- **Open:** a voltage that is not in the table (O32), and a road, stream or canal drawn as a line (O33).

Site also gives a default per obstacle type for whether a cable may cross (Q8, Q15). Nothing in phase 5 uses it, so it is not drawn. It is recorded with O1 and is added when Detailed Design needs it.

## What a design pins

Status: Proposed

```mermaid
classDiagram
  direction LR
  namespace DesignContext {
    class Design {
      <<external>>
      DesignId id
    }
  }
  namespace SiteContext {
    class SiteRevision {
      <<aggregate root>>
      SiteId and number
    }
  }
  namespace OwnerOpen_O2 {
    class Contour {
      <<aggregate root>>
      ContourId id
      version
    }
  }
  Design ..> SiteRevision : pins revision
  Design ..> Contour : pins version
```

| Rule (invariant)                                                         | Comes from         |
| ------------------------------------------------------------------------ | ------------------ |
| A design keeps its site revision until the user moves it to a newer one. | Domain expert (B5) |
| A new contour survey does not make a new site revision.                  | Domain expert (Q2) |
| A design also keeps the contour version it used.                         | Proposed (A1)      |

- **What a design takes:** 1 pinned site revision, held as its `SiteId` and number, with its plots and its obstacles with their type, height and line voltage. Setbacks, crossings, plot choice and the final buildable area are decided in the design (O1).
- **DesignContext:** Detailed Design, the first design consumer (Q3), modelled in phase 7. This model does not define it.
- **`OwnerOpen_O2` is not a context.** It marks that the owner of Contour, Site or Terrain, is open (O2).
- **Not ruled out:** pre-bid work is a backlog, not dropped (B16, Q14, [ADR 037](../../adr/037-detailed-design-before-pre-bid-estimation.md)). It needs the area of each plot and the centroid, and both are in the model.
