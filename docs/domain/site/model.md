# Site: model

The Site aggregate, what it holds and the rules it keeps. The words come from [glossary.md](glossary.md); the reasons come from [interview.md](interview.md). This is a first draft, and the answers to batch 2 complete it for phase 5.

## Site

Status: Proposed

```mermaid
classDiagram
  direction TB
  namespace SiteContext {
    class Site {
      <<aggregate root>>
      SiteId id
      version
      centroid
      derived area in m²
      derived perimeter in m
      derived plot count
      revise()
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
  }
  namespace DesignContext {
    class Design {
      <<external>>
      DesignId id
    }
  }
  Site "1" *-- "0..*" Plot : contains
  Site "1" *-- "0..*" Obstacle : contains
  Obstacle --> "1" ObstacleType : is of
  Design ..> Site : pins version
```

| Rule (invariant)                                                                                              | Comes from                                                    |
| ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| A change to a site makes a new version of the same site.                                                      | Domain expert (B4)                                            |
| A plot is 1 closed boundary.                                                                                  | Domain expert (B6)                                            |
| A site holds only valid, closed plots.                                                                        | Domain expert (B12)                                           |
| Plots may be disjoint and far apart.                                                                          | Domain expert (B6)                                            |
| An obstacle's height is 0 for a surface, and above 0 for something that casts a shadow.                       | Domain expert (B7)                                            |
| An obstacle has exactly 1 type.                                                                               | Proposed, from "some obstacle types have specific rules" (Q1) |
| A transmission line has a voltage.                                                                            | Proposed, from B7 and Q1                                      |
| An obstacle belongs to the site, not to a plot, because 1 transmission line or canal can cross several plots. | Proposed (O22)                                                |
| The centroid of the site drives pitch and tilt.                                                               | Domain expert (B14)                                           |
| A site holds no setback.                                                                                      | Domain expert (Q1b)                                           |

- **Identity:** `SiteId` (`site_`), from the architecture. How a site relates to its project is open (O4), and so is whether plots and obstacles keep their IDs from 1 version to the next (O7).
- **Consistency boundary:** a site with its plots and obstacles. Contour is outside it (Q2). The grid substation is assumed to be outside it (A1, O3).
- **References:** whether a site holds its `ProjectId` is open (O4).
- **Events:** none yet. What makes a new version is open (O5).
- **Multiplicity:** the diagram allows a site with no plot until O8 is answered.
- **What a design takes:** Site supplies the plots and the obstacles. Buildable area is worked out per design, because the setbacks belong to the design (A2, Q1b).
- **DesignContext in the diagram:** the context to be named (O14). No such context exists yet, and this model does not define one.
- **Derived values:** area, perimeter and plot count come from the plots (B14). Whether they are stored is open (O11).
- **Not drawn:** the rules an obstacle carries, such as whether cables may cross (B7, B8, O9), and the source and accuracy of the land data (O12).
- **Not ruled out:** pre-bid work is deprioritized, not dropped (B16). It needs the area of each plot and the centroid, and both are in the model.

## Site import

Status: Proposed

```mermaid
classDiagram
  direction LR
  namespace SiteContext {
    class SiteImport {
      <<aggregate root>>
      SiteImportId id
      draft plots
      draft obstacles
      site version it started from [0..1]
      correct()
      confirm()
      discard()
    }
    class Source {
      <<value object>>
      file or drawing
      file name
      upload date
      uploaded by
    }
    class Site {
      <<aggregate root>>
      SiteId id
      version
    }
  }
  SiteImport --> "1" Source : comes from
  SiteImport ..> Site : by id
```

| Rule (invariant)                                                                          | Comes from                          |
| ----------------------------------------------------------------------------------------- | ----------------------------------- |
| An import is a draft until the user confirms it. Nothing in a draft is part of the site.  | Architecture, "Core domain model"   |
| A draft with an open boundary or another defect cannot be confirmed.                      | Proposed, from B12                  |
| Confirming a draft makes 1 site version.                                                  | Proposed (A8)                       |
| A draft that started from an older site version than the current one cannot be confirmed. | Proposed, on the pattern of ADR 031 |

- **Identity:** `SiteImportId` (`simp_`), from the architecture.
- **Consistency boundary:** 1 import with its draft shapes, apart from the site, so that a long review does not hold the site.
- **States:** in [lifecycle.md](lifecycle.md).
- **Open:** which defects are repaired, asked about or rejected (O10), and what the source must record (O12).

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
    class Site {
      <<aggregate root>>
      SiteId id
      version
    }
  }
  namespace OwnerOpen_O2 {
    class Contour {
      <<aggregate root>>
      ContourId id
      version
    }
  }
  Design ..> Site : pins version
  Design ..> Contour : pins version
  Contour ..> Site : by id
```

| Rule (invariant)                                                        | Comes from                                     |
| ----------------------------------------------------------------------- | ---------------------------------------------- |
| A new contour survey does not make a new site version.                  | Domain expert (Q2)                             |
| A design keeps its site version until the user moves it to a newer one. | Domain expert (B5)                             |
| A design also keeps the contour version it used.                        | Proposed (A1)                                  |
| Contour belongs to 1 site.                                              | Proposed, from "associated with the site" (B9) |

`OwnerOpen_O2` is not a context: it marks that the owner of Contour, Site or Terrain, is open (O2). `DesignContext` stands for the context that will own designs (context to be named, O14). A setback is not in this model: it is a requirement on the context that owns designs (O1).
