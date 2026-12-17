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
      revise(plots, obstacles, source)
    }
    class SiteRevision {
      <<entity>>
      number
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
      file name
      upload date
      uploaded by
      coordinate system
      accuracy [0..1]
      survey date [0..1]
    }
  }
  namespace ProjectContext {
    class Project {
      <<external>>
      ProjectId id
    }
  }
  Site ..> Project : by id
  Site "1" *-- "1..*" SiteRevision : has
  SiteRevision "1" *-- "1..*" Plot : contains
  SiteRevision "1" *-- "0..*" Obstacle : contains
  SiteRevision --> "1" Source : came from
  Obstacle --> "1" ObstacleType : is of
```

| Rule (invariant)                                                                                              | Comes from                   |
| ------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| A site belongs to 1 project, and has its own ID.                                                              | Domain expert (Q6)           |
| A project has at most 1 site. This is 1 rule, checked when a site is added, and it can be relaxed later.      | Domain expert (Q6)           |
| A change to plots or obstacles makes the next site revision. An existing revision never changes.              | Domain expert (B4, Q13)      |
| A site revision has at least 1 plot.                                                                          | Domain expert (Q7)           |
| A plot is 1 closed, valid boundary. Plots may be disjoint and far apart.                                      | Domain expert (B6, B12)      |
| An obstacle belongs to the site, not to a plot, because 1 transmission line or canal can cross several plots. | Domain expert (Q8)           |
| An obstacle has exactly 1 type. A transmission line has a voltage.                                            | Domain expert (Q8)           |
| An obstacle's height is 0 for a surface, and above 0 for something that casts a shadow.                       | Domain expert (B7)           |
| A plot or an obstacle that does not change keeps its ID in the next revision.                                 | Domain expert (Q13, A9)      |
| Positions are in WGS 84. Area and perimeter are measured on the ground.                                       | Domain expert (Q11)          |
| The centroid drives pitch and tilt, and gives the time zone.                                                  | Domain expert (B14, Q13)     |
| No rule depends on the source. It is information only.                                                        | Domain expert (Q7)           |
| A site holds no setback, no crossing rule and no choice of plots.                                             | Domain expert (Q1b, Q8, B11) |

- **Identity:** `SiteId` (`site_`). A revision is named by its site and its number, as an equipment spec revision is (ADR 017).
- **Consistency boundary:** a site with its revisions. Contour is outside it (Q2).
- **At most 1 site per project:** the rule spans sites, so no single site can check it. It sits in 1 domain policy, used when a site is added.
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
      resolve(shape, choice)
      confirm()
      discard()
    }
    class DraftShape {
      <<entity>>
      shape as uploaded
      shape as repaired [0..1]
      use: plot, obstacle or left out
    }
    class Defect {
      <<value object>>
      kind
      repaired or open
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
  SiteImport --> "1" Source : came from
```

| Rule (invariant)                                                                           | Comes from                          |
| ------------------------------------------------------------------------------------------ | ----------------------------------- |
| An import is a draft until the user confirms it. Nothing in a draft is part of the site.   | Architecture, "Core domain model"   |
| The user sees each shape as it was uploaded, with its defects marked.                      | Domain expert (Q10)                 |
| A gap of up to 100 m in a boundary is closed automatically, and the repair is shown.       | Domain expert (Q10)                 |
| An ambiguous defect stays open until the user resolves it.                                 | Domain expert (Q10)                 |
| A file that cannot be read, or that holds no usable shape, is rejected and makes no draft. | Domain expert (Q10)                 |
| A draft cannot be confirmed while a defect is open, or with no plot.                       | Proposed, from B12 and Q7           |
| Confirming a draft makes 1 site revision, however many shapes it changes.                  | Domain expert (Q13, A8)             |
| A draft that started from an older revision than the current one cannot be confirmed.      | Proposed, on the pattern of ADR 031 |

- **Identity:** `SiteImportId` (`simp_`), from the architecture.
- **Consistency boundary:** 1 import with its draft shapes. Confirming changes the import and the site in 1 transaction. This is a deliberate exception to 1 aggregate per transaction: the user waits for the result, and both belong to this context.
- **Method of sourcing:** KML and KMZ in phase 5. DXF, drawing by hand and DWG come later and end in the same draft, so Site does not change.
- **Open:** what the user can do in review (O30), and how a road is kept from being closed into a plot (O29).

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
    class SiteRevision {
      <<entity>>
      number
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
  BuildableAreaPreview ..> SiteRevision : of 1 revision
  BuildableAreaPreview ..> SetbackRules : applies the defaults
```

| Rule (invariant)                                                                                                  | Comes from                            |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| The system always has a default setback. It depends on the obstacle's type, and for a line on its voltage.        | Domain expert (Q1)                    |
| A line's right-of-way is its default setback, not a strip stored on the site.                                     | Domain expert (Q9)                    |
| The preview uses default setbacks only. It is not stored, and it is not a design.                                 | Domain expert (Q5)                    |
| The preview is the land inside the plots, less the setback from each boundary and each obstacle with its setback. | Proposed. The boundary setback is A6. |

The distances are not known yet (O26), nor is the full list of obstacle types (O27).

Site also gives a default per obstacle type for whether a cable may cross (Q8). Nothing in phase 5 uses it, so it is not drawn. It is recorded in O1 and is added when Detailed Design needs it.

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
      <<entity>>
      number
    }
  }
  namespace OwnerOpen_O2 {
    class Contour {
      <<aggregate root>>
      ContourId id
      version
    }
  }
  Design ..> SiteRevision : pins version
  Design ..> Contour : pins version
```

| Rule (invariant)                                                         | Comes from         |
| ------------------------------------------------------------------------ | ------------------ |
| A design keeps its site revision until the user moves it to a newer one. | Domain expert (B5) |
| A new contour survey does not make a new site revision.                  | Domain expert (Q2) |
| A design also keeps the contour version it used.                         | Proposed (A1)      |

- **What a design takes:** 1 pinned site revision, with its plots and its obstacles with their type, height and line voltage. Setbacks, crossings, plot choice and the final buildable area are decided in the design (O1).
- **DesignContext:** Detailed Design, the first design consumer (Q3), modelled in phase 7. This model does not define it.
- **`OwnerOpen_O2` is not a context.** It marks that the owner of Contour, Site or Terrain, is open (O2).
- **Not ruled out:** pre-bid work is a backlog, not dropped (B16, Q14). It needs the area of each plot and the centroid, and both are in the model.
