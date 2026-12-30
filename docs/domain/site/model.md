# Site: model

The aggregates of the Site context, what they hold and the rules they keep. The words come from [glossary.md](glossary.md); the reasons come from [interview.md](interview.md). It covers what phase 5 needs.

## Site

Status: Agreed, 29 Dec 2026, Arun Patra

```mermaid
classDiagram
  direction TB
  namespace SiteContext {
    class Site {
      <<aggregate root>>
      SiteId id
      current revision number
      state: active or removed
      remove()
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
      plot setback in m [0..1]
    }
    class Plot {
      <<entity>>
      PlotId id
      name
      outer boundary
      holes [0..*]
      own setback in m [0..1]
      derived area in m²
      derived perimeter in m
    }
    class Obstacle {
      <<entity>>
      ObstacleId id
      name
      shape
      origin: from a file, or added by hand
      own setback in m [0..1]
      derived area in m² or length in m
    }
    class ObstacleFacts {
      <<value object>>
      height in m [0..1]
      canopy width in m [0..1]
      width in m [0..1]
    }
    class ObstacleType {
      <<value object>>
      kind
      line voltage: in V, or not known [0..1]
      line current: AC or DC [0..1]
    }
    class Source {
      <<value object>>
      date
      added by
      edited from revision [0..1]
      coordinate system [0..1]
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
  Obstacle --> "1" ObstacleFacts : has
  ObstacleFacts --> "1" ObstacleType : is of
```

| Rule (invariant)                                                                                                                                                                              | Comes from                                                                                        |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| A site belongs to 1 project, and has its own ID.                                                                                                                                              | Domain expert (Q6)                                                                                |
| A project has at most 1 site that is not removed. This is 1 rule, checked when a site is added, and it can be relaxed later.                                                                  | Domain expert (Q6, Q86)                                                                           |
| A site can be removed. Its revisions are kept, and nothing about it changes after that.                                                                                                       | Domain expert (Q86)                                                                               |
| A site is not removed once a design uses one of its revisions.                                                                                                                                | Domain expert (Q86); Assumption (A93)                                                             |
| After a removal, the next import makes a new site, with its own ID, at revision 1. It takes nothing from the removed one.                                                                     | Assumption (A77)                                                                                  |
| A removed site cannot be brought back.                                                                                                                                                        | Assumption (A92)                                                                                  |
| A site starts at revision 1, and its next revision is its current number plus 1.                                                                                                              | DDD review; domain expert (B4)                                                                    |
| A change to plots or obstacles makes the next site revision. A site revision never changes.                                                                                                   | Domain expert (B4, Q13)                                                                           |
| A site revision has at least 1 plot.                                                                                                                                                          | Domain expert (Q7)                                                                                |
| A plot is 1 closed, valid outer boundary, and may have holes. A hole is not part of its area. Plots may be disjoint and far apart.                                                            | Domain expert (B6, B12, Q30)                                                                      |
| Plots do not overlap in a new revision: 2 of them share at most 1 m², which is an error of drawing.                                                                                           | Domain expert (Q112); 1 m² is Assumption (A30, A136)                                              |
| A revision that was saved before this rule may have plots that overlap. It stays as it is.                                                                                                    | Assumption (A141)                                                                                 |
| The site's area counts land that plots share once, so it can be less than the sum of its plots.                                                                                               | Domain expert (Q28)                                                                               |
| A plot's perimeter follows its outer boundary. The site's perimeter follows the outer edge: plots that touch, overlap or lie within 1 m of each other count as joined. Holes are not counted. | Domain expert (Q37, Q43)                                                                          |
| Plots and obstacles have a name, taken from the file, which the user may change. Names need not be unique.                                                                                    | Domain expert (Q32)                                                                               |
| A name has at most 120 characters. A longer name in a file is cut.                                                                                                                            | Assumption (A31)                                                                                  |
| An obstacle belongs to the site, not to a plot, because 1 transmission line or canal can cross several plots.                                                                                 | Domain expert (Q8)                                                                                |
| An obstacle has exactly 1 type: tree, building, water body, stream, canal, road, transmission line or other.                                                                                  | Domain expert (Q8, Q16)                                                                           |
| A transmission line has a voltage, or its voltage is "not known". No other type has either.                                                                                                   | Domain expert (Q8, Q35)                                                                           |
| Which facts an obstacle takes depends on its type and on its form: a point, a line or an area. The domain says which, and gives the start of each. No screen holds them.                      | DDD review; Assumption (A94, A96)                                                                 |
| A tree is a point or an area, never a line. It takes a height above the ground, which starts at 10 m, from a file or by hand.                                                                 | Domain expert (Q93, Q97); Assumption (A94, A102)                                                  |
| Only a tree that is a point takes a canopy width. It is above 0 and starts at 5 m. For a tree with an area, the area is the canopy.                                                           | Domain expert (Q93, Q95); Assumption (A94)                                                        |
| A building or another obstacle with an area takes a height, which starts at 0. As a point or a line it takes none.                                                                            | Domain expert (Q79); Assumption (A96)                                                             |
| A height of 0 means that no height was given. The user is told so, and that a height is needed only where the shade matters.                                                                  | Domain expert (Q79); that 0 is never a given height is Assumption (A148)                          |
| A water body, stream, canal, road or transmission line takes no height.                                                                                                                       | Domain expert (Q80, Q81)                                                                          |
| A transmission line is AC unless the user says it is DC.                                                                                                                                      | Domain expert (Q34)                                                                               |
| Only a road, stream or canal drawn as a line may have a width. The user gives it, and it is optional.                                                                                         | Domain expert (Q23)                                                                               |
| A `PlotId` means a piece of land, not its exact shape. A corrected plot keeps its ID when its shape or its name changes between revisions.                                                    | Domain expert (Q24)                                                                               |
| Plots are not versioned separately. The site revision versions everything.                                                                                                                    | Domain expert (Q24)                                                                               |
| A plot keeps its ID in the next revision when its shape is identical, or when a shape is matched with it.                                                                                     | Domain expert (Q24, A9, Q100)                                                                     |
| An obstacle keeps its ID in the same way: when its shape is identical, or when a shape is matched with it.                                                                                    | DDD review (Q24); domain expert (Q100)                                                            |
| 2 boundaries are identical when they have the same corners, to within 1 cm. A corner that only 1 of them has, and that lies on a straight side of the other, is no difference.                | Assumption (A122); [ADR 041](../../adr/041-site-geometry-in-wgs84-measured-on-a-local-plane.md)   |
| An obstacle came from a file, or was added by hand. A matched obstacle whose shape comes from a new file counts as from a file.                                                               | Assumption (A81, A90)                                                                             |
| An obstacle added by hand gets a new ID when its draft is confirmed, and keeps it in each later revision until it is removed or dropped.                                                      | Follows from Q24 and Q88                                                                          |
| Positions are in WGS 84. Area and perimeter are measured on the ground.                                                                                                                       | Domain expert (Q11)                                                                               |
| The domain measures every figure the screens show: a plot's area and perimeter, a line's length, an obstacle's area or length. The screens measure nothing.                                   | Domain expert (Q64), [ADR 041](../../adr/041-site-geometry-in-wgs84-measured-on-a-local-plane.md) |
| The area of a plot depends on its boundary only. An obstacle or a setback changes the buildable area, never the area.                                                                         | Domain expert (Q125)                                                                              |
| The centroid drives pitch and tilt, and gives the time zone.                                                                                                                                  | Domain expert (B14, Q13)                                                                          |
| No rule depends on the source. It is information only. Accuracy and survey date are optional, and are given when an import starts from a file.                                                | Domain expert (Q7, Q42)                                                                           |
| A revision made without a file has the source "edited from revision N".                                                                                                                       | Domain expert (Q36)                                                                               |
| An imported file is kept as it was uploaded.                                                                                                                                                  | Architecture, "Files"                                                                             |
| A site revision may hold a plot setback: 1 distance for all its plots, for the perimeter road. A user gave it. Without one, the default for the plot boundary applies, which is 6 m.          | Domain expert (Q108, Q109)                                                                        |
| A plot and an obstacle may each hold an own setback, which a user gave: 0 m or more. A plot's own setback replaces the plot setback for that plot only.                                       | Domain expert (Q103, Q108, Q109); 0 m or more is Assumption (A124)                                |
| A site holds no crossing rule and no choice of plots.                                                                                                                                         | Domain expert (Q8, B11)                                                                           |

- **Identity:** `SiteId` (`site_`). A site revision is named by its `SiteId` and its number, so it has no ID of its own.
- **Consistency boundary:** 2 small aggregates. Site decides which number comes next. A site revision holds the land, and is loaded without the others. Contour is outside both (Q2).
- **At most 1 site per project:** the rule spans sites, so no single site can check it. It sits in 1 domain policy, used when a site is added, with a guard in the database against 2 confirmations at the same moment. Both count only sites that are not removed.
- **Removing a site** ([ADR 049](../../adr/049-a-site-can-be-removed.md)): the site has the state, and its revisions do not change. A draft that is open is discarded in the same transaction (A79), so no draft is left for a site that is gone. The removal names the draft that the person was told about. When another draft is open, the removal is refused, so that the page can ask again (A105). Site asks Detailed Design whether a design uses the site. Until that context exists (phase 7), the answer is no.
- **Original file:** optional in the model, because drawing by hand has none. A revision edited from another has none either. Its shapes came from that revision, so the file and the coordinate system are found in that revision's source.
- **References:** the project, by ID.
- **Setbacks:** only what a user gave is held. The default is looked up, so the site always says where a setback comes from. Changing the plot setback or an own setback makes the next site revision.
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
      starts from: a file, or the current revision
      revision it started from [0..1]
      different land: yes or no
      plot setback in m [0..1]
      contents not shown
      changesAgainst(revision)
      suggestedOutlines()
      acceptOutlines(outlines, single shapes)
      acceptObstacles(suggested obstacles)
      mark(shapes, mark, obstacle type [0..1])
      describe(shape, name, facts and setback)
      givePlotSetback(distance, or none for the default)
      joinPoints(points)
      joinPlots(2 plots)
      keepSharedLand(plot, other plot)
      overlapAnswers(2 plots)
      resolve(shape, choice)
      undoRepair(shape, defect)
      undo()
      redo()
      confirmMatch(shape, plot or obstacle)
      markAsNew(shape)
      addObstacle(shape, obstacle type)
      redrawObstacle(obstacle, shape)
      removeObstacle(obstacle)
      bringBackObstacle(obstacle)
      checkObstacles()
      areaOfPlots()
      readiness()
      progress()
      confirm()
      discard()
    }
    class DraftShape {
      <<entity>>
      place in the draft's order
      name in the file [0..1]
      name
      folder in the file [0..1]
      area written in the file [0..1]
      shape as uploaded or as drawn
      origin: from a file, or added by hand
      shape as repaired [0..1]
      mark: plot, obstacle or left out [0..1]
      own setback in m [0..1]
      height in m [0..1]
      canopy width in m [0..1]
      width in m [0..1]
    }
    class Match {
      <<value object>>
      plot or obstacle ID
    }
    class Defect {
      <<value object>>
      kind: gap, self-crossing, crossing hole or other
      reason, for other: too few corners, hole cannot be cut or loop in a hole
      open, repaired, undone or resolved
      location [0..1]
    }
    class Overlap {
        <<value object>>
        2 plots, by place
        to solve, strip fixed, kept as now, or answered by the user
        shared land and its area in m²
        plot that keeps it [0..1]
        plots that can keep it [0..2]
      plot that lies inside the other [0..1]
    }
    class OverlapAnswer {
        <<value object>>
        keep, join or leave out
        plot that it names
        plots after it, with their area in m²
        plots that are gone [0..2]
        applies now
    }
    class Readiness {
      <<value object>>
      blockers: kind and count
      too much land: its area in m² [0..1]
      notices: kind and count
    }
    class AreaLimit {
      <<value object>>
      most area of the plots together in m²
    }
    class Change {
      <<value object>>
      kind: added, removed, corrected or unchanged
      plot or obstacle
      name [0..1]
      plot or obstacle ID [0..1]
      place in the file [0..1]
      corrected: shape, name, facts or setback [0..*]
      old and new area in m², for a plot [0..1]
      dropped: yes or no
    }
    class SplitPlot {
      <<value object>>
      PlotId id
      name
      pieces with their areas [2..*]
    }
    class OutlineSuggestions {
      <<domain service>>
      findIn(shapes)
    }
    class SuggestedOutline {
      <<value object>>
      name [0..1]
      folder in the file
      area in m²
      1 area, or the lines, areas or points it is joined from, by place [1..*]
      the named obstacles inside it, by place [0..*]
      shapes inside it that can be a plot, by place [0..*]
    }
    class SiteSuggestions {
      <<domain service>>
      suggestFor(import)
      namedType(shape)
    }
    class ObstacleWords {
      <<value object>>
      word and obstacle type [1..*]
      typeOf(name)
    }
    class SiteSuggestion {
      <<value object>>
      suggested outlines [0..*]
    }
    class SuggestedObstacle {
      <<value object>>
      draft shape by place
      name that it is suggested by
      voltage to check [0..1]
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
  DraftShape --> "0..*" DraftShape : joined from points, lines, areas or plots
  DraftShape --> "0..*" Defect : has
  DraftShape --> "0..1" Match : is the same land as
  DraftShape --> "0..1" ObstacleType : is of, when an obstacle
  SiteImport --> "1" Source : came from
  SiteImport ..> Overlap : works out for its plots
  Overlap --> "1..5" OverlapAnswer : can be solved by
  SiteImport ..> Readiness : works out
  SiteImport ..> AreaLimit : keeps its plots within
  SiteImport ..> Change : works out against a revision
  SiteImport ..> SplitPlot : finds against a revision
  OutlineSuggestions ..> SuggestedOutline : finds in a file
  SiteSuggestions ..> SuggestedOutline : takes the land from
  SiteSuggestions ..> ObstacleWords : reads names with
  SiteSuggestions ..> SiteSuggestion : gives for a draft
  SiteSuggestion *-- "0..*" SuggestedObstacle : holds
  SuggestedObstacle --> "1" ObstacleType : is of
  SiteImport --> "0..*" SuggestedOutline : suggests
```

| Rule (invariant)                                                                                                                                                                                                                                                                                                                                                                                                                   | Comes from                                                                           |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| An import is a draft until the user confirms it. Nothing in a draft is part of the site.                                                                                                                                                                                                                                                                                                                                           | Architecture, "Core domain model"                                                    |
| An import starts from a file, or from the current revision without a file.                                                                                                                                                                                                                                                                                                                                                         | Domain expert (Q36)                                                                  |
| A project has at most 1 change in progress: 1 open draft, however it was started. A second one is refused.                                                                                                                                                                                                                                                                                                                         | Domain expert (Q58, Q60, Q63), ADR 043                                               |
| In a draft from the current revision, the user can change names, obstacle facts (type, height, canopy width, voltage, and AC or DC) and the setback of each plot and obstacle.                                                                                                                                                                                                                                                     | Domain expert (Q36, Q95, Q103)                                                       |
| There the user can also add an obstacle by hand and remove any obstacle. Without a file, no plot is added and no boundary is changed, except to solve an overlap.                                                                                                                                                                                                                                                                  | Domain expert (Q87, Q36); the exception is Assumption (A142)                         |
| In every draft, the user can give the plot setback, or go back to the default. Every plot without an own setback follows it.                                                                                                                                                                                                                                                                                                       | Domain expert (Q108, Q109); every draft, and going back, are Assumption (A124)       |
| In every draft, the user can give a plot or an obstacle an own setback, or remove it. A plot then follows the plot setback again, and an obstacle its default.                                                                                                                                                                                                                                                                     | Domain expert (Q103, Q109); every draft, and removing it, are Assumption (A124)      |
| A draft starts with the plot setback of the current revision, also when it comes from a file, and a plot that is new follows it.                                                                                                                                                                                                                                                                                                   | Domain expert (Q110)                                                                 |
| Adding, removing or leaving out plots does not change the plot setback.                                                                                                                                                                                                                                                                                                                                                            | Assumption (A133)                                                                    |
| A changed plot setback is 1 change of the site, with the old and the new distance. The plots that follow it do not count as corrected. To give the distance that applies already is no change, but the site keeps it as given. Undo takes it back like any other change.                                                                                                                                                           | Assumption (A134)                                                                    |
| A new voltage, or a change between AC and DC, gives a line the default setback of its new values. An own setback that it had is removed, because it was for the old voltage. The user is told, and can change the setback again.                                                                                                                                                                                                   | Domain expert (Q106); AC and DC, and telling the user, are Assumption (A131)         |
| Confirming the assumed voltage keeps an own setback, because the default does not change.                                                                                                                                                                                                                                                                                                                                          | Assumption (A131)                                                                    |
| Changing the type of an obstacle removes its own setback.                                                                                                                                                                                                                                                                                                                                                                          | Assumption (A125)                                                                    |
| The shape of an obstacle added by hand can be changed. The shape of one from a file cannot.                                                                                                                                                                                                                                                                                                                                        | Assumption (A85)                                                                     |
| An obstacle is drawn by hand only as its type allows: as a point, a line or an area. A building is drawn as an area only. The domain says which, and refuses the others.                                                                                                                                                                                                                                                           | Assumption (A86, A95, A71)                                                           |
| A shape drawn by hand is valid from the start: a line has at least 2 different points, and an area has at least 3 different corners and does not cross itself. Otherwise it is refused, and nothing is repaired.                                                                                                                                                                                                                   | Assumption (A87)                                                                     |
| A type that the shape cannot be is refused, from a file or by hand: a point is never a road, stream, canal, transmission line or water body, and a line is never a tree. A shape drawn by hand also follows the rule for drawing above.                                                                                                                                                                                            | Assumption (A71, A102); follows from A86 and A95                                     |
| An obstacle added by hand gets a name from its type and the next free number, and then takes the facts that its type and form take, each at its start. A tree starts 10 m high, a tree that is a point with a canopy 5 m wide, and a transmission line as "not known" and AC.                                                                                                                                                      | Assumption (A89); domain expert (Q35, Q93, Q95)                                      |
| Adding, changing or removing an obstacle is 1 draft change each, so Undo and Redo work on it.                                                                                                                                                                                                                                                                                                                                      | Domain expert (Q78); Assumption (A84)                                                |
| An obstacle that was removed in the draft can be brought back on its own, with its name and facts, until the import is confirmed. That is 1 draft change too.                                                                                                                                                                                                                                                                      | Domain expert (diagram, 22 Dec 2026); Assumption (A104)                              |
| The width of an obstacle drawn as a line can be changed there too.                                                                                                                                                                                                                                                                                                                                                                 | DDD review (A23)                                                                     |
| The user sees every point, line and area as it was uploaded, with its name and folder, and with its defects marked.                                                                                                                                                                                                                                                                                                                | Domain expert (Q10, Q17)                                                             |
| Image overlays, 3D models and links to other files are listed as not shown. A link is never followed.                                                                                                                                                                                                                                                                                                                              | Domain expert (Q17)                                                                  |
| A recorded GPS track is listed as not shown too.                                                                                                                                                                                                                                                                                                                                                                                   | DDD review (O53)                                                                     |
| A line is checked for a gap only when the user marks it as a plot. A gap of up to 100 m is then closed automatically. An obstacle drawn as a line stays as uploaded.                                                                                                                                                                                                                                                               | Domain expert (Q10, Q18, Q40)                                                        |
| An area whose boundary is not closed in the file is checked for the gap when the draft starts.                                                                                                                                                                                                                                                                                                                                     | Assumption (A25)                                                                     |
| Each automatic repair is shown, and the user can undo it.                                                                                                                                                                                                                                                                                                                                                                          | Domain expert (Q10, Q18)                                                             |
| A loop of up to 1 m², where a boundary crosses itself, is removed automatically. For an area, this happens when the draft starts. A boundary that was closed is checked after that.                                                                                                                                                                                                                                                | Domain expert (Q33, Q40)                                                             |
| For a larger loop, the user chooses which part to keep.                                                                                                                                                                                                                                                                                                                                                                            | Domain expert (Q33)                                                                  |
| After undoing the removal of a small loop, the user chooses which part to keep too.                                                                                                                                                                                                                                                                                                                                                | Assumption (A24)                                                                     |
| A hole that crosses its plot's outer edge is cut at the edge automatically. After an undo, the shape can only be left out.                                                                                                                                                                                                                                                                                                         | Domain expert (Q44, Q56)                                                             |
| The cut is made when the draft starts, in any area. If it leaves more than 1 part of over 1 m², or none, the shape can only be left out.                                                                                                                                                                                                                                                                                           | Domain expert (Q45, Q56)                                                             |
| A repair that the user undoes has its own state, undone: the defect is open again because the user undid the repair, and the screen says so. Each rule about an open defect holds for an undone one too.                                                                                                                                                                                                                           | Domain expert (Q66)                                                                  |
| The user can also undo a defect that the user resolved. It then goes back to the state it had before: undone or open.                                                                                                                                                                                                                                                                                                              | Assumption (A29, A40)                                                                |
| The import keeps the user's changes in order. Undo reverses the last one, as often as needed. Redo brings back what was undone, until the user makes a new change, which drops what was undone. Both work until the import is confirmed or discarded.                                                                                                                                                                              | Domain expert (Q78)                                                                  |
| In the steps Boundary and Obstacles, Undo first takes back the ticks of the open screen that are not saved yet, the last one first. When none is left, it reverses the last saved change. Redo brings such a tick back until the user ticks something else. Ticks are not draft changes: they are saved with Continue.                                                                                                             | Domain expert (Q78); Assumption (A149)                                               |
| Going back from Edit site ends the draft without a question when the user has changed nothing in it, because there is no work to lose. A change that was undone still counts as work, because Redo can bring it back. The draft then stays, as after any other change. A draft from a file always stays.                                                                                                                           | Assumption (A147)                                                                    |
| 1 action of the user is 1 change, however many shapes it changes. It keeps only what it touched, before and after: marks, names, facts, repairs, matches, joined plots, suggestions, and whether the obstacles are checked. Undo puts back what was before, and Redo what came after.                                                                                                                                              | DDD review; Assumption (A59)                                                         |
| An automatic repair is not a change of the user's, so Undo does not reach it. Undoing a repair, or a defect that the user resolved, is a change like any other, so Undo and Redo work on it too.                                                                                                                                                                                                                                   | Assumption (A60)                                                                     |
| A gap over 100 m, or a gap whose repair was undone, stays open until the user closes it with a straight line or leaves the shape out.                                                                                                                                                                                                                                                                                              | Domain expert (Q10, Q18, Q41)                                                        |
| A shape with any other defect, such as fewer than 3 different corners, can only be left out.                                                                                                                                                                                                                                                                                                                                       | Domain expert (Q41, Q56)                                                             |
| A shape that can only be left out cannot be marked as a plot or obstacle: the mark is refused.                                                                                                                                                                                                                                                                                                                                     | Domain expert (Q56)                                                                  |
| An "other" defect has 1 of 3 reasons: too few corners, a hole that cannot be cut, or a loop in a hole.                                                                                                                                                                                                                                                                                                                             | Domain expert (Q50, Q51, Q53)                                                        |
| A gap and a self-crossing each have a location, so that the map can show the user where the problem is. For a gap, it is the middle of the straight line between the 2 ends. For a self-crossing, it is the point where the boundary crosses itself at its largest loop. The other kinds have none.                                                                                                                                | DDD review; Assumption (A66)                                                         |
| An outer boundary whose corners all lie in a strip up to 1 mm wide encloses no area, so it has too few corners.                                                                                                                                                                                                                                                                                                                    | Assumption (A37)                                                                     |
| When a file has only points, they are joined in file order into 1 draft plot with a warning. The user accepts it or leaves the points out.                                                                                                                                                                                                                                                                                         | Domain expert (Q29)                                                                  |
| The user can select which points form each plot. They are joined in file order too.                                                                                                                                                                                                                                                                                                                                                | Domain expert (Q29); for any file, DDD review (A18)                                  |
| A joined plot is checked for defects like any other shape. Its last point is joined to its first at any distance.                                                                                                                                                                                                                                                                                                                  | DDD review (A18)                                                                     |
| The user marks shapes as plot, obstacle or left out: one at a time, by folder, or by selecting an area on the map.                                                                                                                                                                                                                                                                                                                 | Domain expert (Q19, Q26)                                                             |
| Marking shapes as obstacles may give them their type in the same change, so that 1 undo takes back both.                                                                                                                                                                                                                                                                                                                           | Assumption (A65)                                                                     |
| A new type starts with its own defaults, and a fact that it does not take is cleared. When a shape is drawn again in another form, the facts that it still takes stay.                                                                                                                                                                                                                                                             | Assumption (A99)                                                                     |
| A map area takes the shapes wholly inside it, and a folder takes the folders inside it. Points are passed over when marking as a plot.                                                                                                                                                                                                                                                                                             | Assumption (A27)                                                                     |
| A map area takes only shapes that the map shows: while the shapes left out are hidden, none of them is selected.                                                                                                                                                                                                                                                                                                                   | DDD review (pull request 79)                                                         |
| The answer to a mark says how many shapes were passed over, by cause: a point for a plot, joined points for an obstacle, or a shape that can only be left out.                                                                                                                                                                                                                                                                     | DDD review (issue 78)                                                                |
| The site boundary is a plot. The import suggests which outlines to mark as plots. In a first import, and for different land, it never marks 1 itself.                                                                                                                                                                                                                                                                              | Domain expert (Q68); Assumption (A111)                                               |
| Every clean area that is not inside another outline is suggested, whether or not it holds anything. A closed line is suggested when it holds other areas or lines. The largest comes first, with its name, folder and area. The user accepts the ones they want.                                                                                                                                                                   | Domain expert (Q69, Q76)                                                             |
| Land that touches, overlaps or lies within 1 m is suggested as 1 outer boundary. Land further apart stays separate. The separate pieces can still be marked by hand. An area whose name stands for an obstacle, at the start or at the end, is never a part of it. An exception is one with the word at the end that is larger than each other piece of land. One that has this land all around it leaves no hole in it.           | Domain expert (Q72, Q73, Q43); Domain expert (Q124); Assumption (A158, A159, A160)   |
| A closed line is part of that land only when it holds other areas or lines. A drawn area always is.                                                                                                                                                                                                                                                                                                                                | Assumption (A50)                                                                     |
| Land that the outer boundary encloses and no outline covers is filled when it is up to 1 m wide on average. Wider land stays a hole.                                                                                                                                                                                                                                                                                               | Assumption (A51)                                                                     |
| An outline may be an area, or joined from the lines of 1 folder. Lines are joined where their ends meet, a line drawn twice counts once, and a gap within the gap limit is closed.                                                                                                                                                                                                                                                 | Domain expert (Q69); Assumption (A44, A45)                                           |
| In a file with only points, points with the same word and running numbers are joined in the order of their numbers. The outline is suggested when it does not cross itself and its closing edge is no longer than its longest step.                                                                                                                                                                                                | Assumption (A70)                                                                     |
| Land with no boundary drawn around it is not part of the site, also when the lines of parcels enclose it. The user who wants it draws its boundary in the file.                                                                                                                                                                                                                                                                    | Domain expert (Q75)                                                                  |
| Only areas and lines count as the other shapes that a closed line holds. An outline that larger ones cover together by 95% is inside them and is not suggested. There is no smallest size.                                                                                                                                                                                                                                         | Assumption (A42, A43, A46)                                                           |
| A shape is inside an outline or a plot when at least 95% of its area or length lies inside. A point is inside when it lies in it.                                                                                                                                                                                                                                                                                                  | Assumption (A43)                                                                     |
| The suggestions come from the file, when the draft starts. A mark does not change them. They are found again after a fix to an area that may be a boundary, and after the undo of its repair. A plot that the user accepted stays a plot.                                                                                                                                                                                          | DDD review; Assumption (A48, A55)                                                    |
| An area with an open defect may be a boundary while it has no mark and does not lie inside a suggested outline. The import lists these areas, largest first, so that the user fixes them before accepting.                                                                                                                                                                                                                         | DDD review; Assumption (A54, A56)                                                    |
| Suggested outlines never share more land than an error of drawing, so their areas add up. Only an area whose name stands for an obstacle may share land with another one.                                                                                                                                                                                                                                                          | Follows from Q72 and A43; Assumption (A30); Assumption (A158)                        |
| Accepting says which suggested outlines are the land. The chosen ones become plots. Each other suggested outline is left out, except one whose name stands for an obstacle: it keeps its mark, or stays without one. It is 1 change.                                                                                                                                                                                               | Assumption (A57); DDD review                                                         |
| Accepting can also take single shapes of the file, in the same change. Then the outlines and the shapes together are all of the land, and each other plot is left out. The area limit counts both.                                                                                                                                                                                                                                 | Assumption (A161)                                                                    |
| An outline and a shape inside it are never accepted together: the change is refused. While the user ticks, the last tick wins, and clears the ticks that it cannot go with.                                                                                                                                                                                                                                                        | Assumption (A162)                                                                    |
| Looking at a shape changes nothing. Only a tick or a named button chooses.                                                                                                                                                                                                                                                                                                                                                         | Domain expert (Q126)                                                                 |
| A joined outline takes the place of the plots that were accepted from its parts, so no land is in 2 plots because of the suggestions.                                                                                                                                                                                                                                                                                              | Assumption (A58)                                                                     |
| An accepted outline is marked as a plot, with the same checks. It is matched with the current revision like any other shape. The lines or areas it was joined from are parts of it, so they are not left out.                                                                                                                                                                                                                      | Domain expert (Q68, Q24, Q40); Assumption (A44)                                      |
| The import also suggests a site in auto mode: the outlines as plots, then obstacles with their types. In a first import, and for different land, the user accepts each in 1 change, with the rows left ticked, or chooses by hand.                                                                                                                                                                                                 | Domain expert (Q82)                                                                  |
| In a corrected file, where at least 1 plot matches, the import takes the suggested plots and then the suggested obstacles itself when the draft starts. The user can leave out each one. Nothing else is marked or left out by this.                                                                                                                                                                                               | Assumption (A111)                                                                    |
| An outline and an area inside it are never both taken, unless the current revision has both plots, 1 inside the other. Then both keep their IDs, also when the new file changed them. A plot that was joined is matched with the joined outline, and plots that only touch are matched with their own areas.                                                                                                                       | Assumption (A113, A120)                                                              |
| When an area of an outline is matched, the other areas that it is joined from become plots of their own, if the matched plots cover at least half of the outline. Otherwise they stay without a mark.                                                                                                                                                                                                                              | Assumption (A113, A117)                                                              |
| After a fix to an area, the outlines that it changes are matched again, in the same change.                                                                                                                                                                                                                                                                                                                                        | Assumption (A119)                                                                    |
| In a corrected file, that change also takes the fixed area as a plot when it is new land: with the outline that it is now a part of, or alone. It brings in no other land, and what the user marked or said stays. Undoing a repair adds nothing.                                                                                                                                                                                  | Assumption (A121)                                                                    |
| What the import takes when the draft starts is not a change of the user's, so Undo does not reach it.                                                                                                                                                                                                                                                                                                                              | Assumption (A115)                                                                    |
| Auto mode leaves out an outline whose name starts with a word for an obstacle, and one smaller than 1% of the largest. A word at the end of a name takes no land away: the outline is listed, without a tick.                                                                                                                                                                                                                      | Assumption (A72, A74), Assumption (A158)                                             |
| An obstacle is suggested by its name, from a published word list, on a best-effort basis. The name starts or ends with the word. Case does not matter, and a number may follow the word. A name with a voltage in kV stands for a transmission line, when no word says otherwise.                                                                                                                                                  | Domain expert (Q83); Assumption (A67)                                                |
| Each shape says which obstacle type its name stands for, by the same words. It is a hint and not a fact: "Plot near the canal" names a canal and is none. It decides nothing, and the user may still choose the shape as land.                                                                                                                                                                                                     | Assumption (A163)                                                                    |
| A number with the unit kV is the voltage of a transmission line, and so is a number from 11 up after a transmission line word. When another number beside it leaves a doubt, as in "132-33 kV", and in each other case, the voltage is not known.                                                                                                                                                                                  | Domain expert (Q85); Assumption (A68)                                                |
| An area named as a stream is suggested as a water body. A line is never suggested as a tree. A point is suggested only as a tree, a building or another obstacle, and never when a suggested boundary is joined from it.                                                                                                                                                                                                           | Assumption (A69, A70, A71, A102)                                                     |
| An obstacle is suggested only inside a plot of the import, across its edge, or within the largest default setback of it. While the import has no plot, none is suggested. An area that is listed as land because of its name is suggested as an obstacle once the user has a plot and did not take it as one.                                                                                                                      | Assumption (A73); Assumption (A158)                                                  |
| A shape that has a mark or a match, or that can only be left out, is not suggested as an obstacle.                                                                                                                                                                                                                                                                                                                                 | DDD review                                                                           |
| Accepting the suggested obstacles marks each chosen one with its type and voltage, leaves each other suggested one out, and says that the obstacles are checked. Choosing none is allowed.                                                                                                                                                                                                                                         | Domain expert (Q82, Q84); Assumption (A75)                                           |
| A suggestion is open while something in it waits for the user. Fixing a boundary or undoing a repair does not close it. Undoing an accept opens it again.                                                                                                                                                                                                                                                                          | Domain expert (Q82); DDD review                                                      |
| A suggested plot waits while it is neither accepted nor left out. A suggested obstacle waits while it has no mark and the obstacles are not checked.                                                                                                                                                                                                                                                                               | DDD review                                                                           |
| The step Boundary opens with the land as it is chosen. While the import has no plot, the suggested plots that wait are chosen. Once it has a plot, however that happened, only the accepted ones are, and the others are listed without a tick. So going back and going on changes nothing. An outline whose name ends with a word for an obstacle is not chosen by the import, unless it is larger than each other piece of land. | Domain expert (Q82); Assumption (A150); Assumption (A158, A159)                      |
| An outline is accepted while its shape is marked as a plot, however that happened. One that can only be left out is no longer an outline to suggest.                                                                                                                                                                                                                                                                               | DDD review (Q56)                                                                     |
| A joined outline has no name of its own. Accepting it gives it a name such as "Plot 1", and the folder that its pieces share is shown beside it.                                                                                                                                                                                                                                                                                   | Assumption (A49)                                                                     |
| A single line that closes on itself is suggested as that line, with its own name. Accepting it marks the line as a plot and adds no shape.                                                                                                                                                                                                                                                                                         | Assumption, DDD review                                                               |
| 1 quiet line on the last step says how many shapes of the file nobody has marked, and leads to them, so that the user can still mark one. It counts each of them, also inside a plot and a point alone. It does not count what the user left out, nor what a joined plot is made from.                                                                                                                                             | Domain expert (Q102); Assumption (A123)                                              |
| A shape that is not marked is left out. The line on the last step says how many there are (Q102).                                                                                                                                                                                                                                                                                                                                  | Domain expert (Q26, Q102)                                                            |
| The user gives an obstacle its type and may change the facts that it takes: a height, a canopy width, or for a transmission line its voltage or "not known". A line starts as "not known" and AC.                                                                                                                                                                                                                                  | Domain expert (Q19, Q34, Q35, Q93, Q95); the start is DDD review (A22)               |
| 2 marked plots that share more than 1 m² overlap. The review shows each place, with its size.                                                                                                                                                                                                                                                                                                                                      | Domain expert (Q28, Q112); Assumption (A30)                                          |
| A place is a strip when it is at most 1 m wide on average, which is its area over half the length of its edge. Each place is measured alone.                                                                                                                                                                                                                                                                                       | Domain expert (Q113); Assumption (A135)                                              |
| The import fixes a strip itself: the larger of the 2 plots keeps it, and the other loses it. The review says so in 1 line.                                                                                                                                                                                                                                                                                                         | Domain expert (Q113)                                                                 |
| A strip goes to the smaller plot when it would cut that one in 2. When it would cut both, the user solves it.                                                                                                                                                                                                                                                                                                                      | Assumption (A138)                                                                    |
| A wider overlap must be solved by the user before the draft can be confirmed: join the 2 plots into 1, say which of them keeps the shared land, or, in a draft from a file, leave 1 of them out.                                                                                                                                                                                                                                   | Domain expert (Q112, Q115)                                                           |
| The answer holds for all wide places of the 2 plots.                                                                                                                                                                                                                                                                                                                                                                               | Assumption (A135)                                                                    |
| A plot can keep the shared land only when the other one stays in 1 piece, or has no land left. Parts of up to 1 m² do not count, and are dropped. The domain says which of the 2 can.                                                                                                                                                                                                                                              | Domain expert (Q115); the parts of up to 1 m² are Assumption (A138)                  |
| A plot that has no land left after an overlap is solved is left out.                                                                                                                                                                                                                                                                                                                                                               | Assumption (A137)                                                                    |
| Joining 2 plots makes 1 joined plot with their outer boundary. It takes the name and the own setback of the larger one, and is matched like any other shape.                                                                                                                                                                                                                                                                       | Domain expert (Q112, Q115)                                                           |
| Overlaps are worked out again after each change to the plots. First the user's answers apply, in their order, then the strips are fixed. An answer holds while both shapes are marked as plots.                                                                                                                                                                                                                                    | Assumption (A140, A145)                                                              |
| To join 2 plots, or to say which one keeps the land, never takes land from the site. An answer moves only land that the 2 plots still share.                                                                                                                                                                                                                                                                                       | Assumption (A140)                                                                    |
| To join 2 plots or to say which one keeps the land is 1 change each, so Undo and Redo work on it. A strip that the import fixes is not a change of the user's.                                                                                                                                                                                                                                                                     | Domain expert (Q78); follows from A60                                                |
| The user can give another answer for the same 2 plots, also for a strip.                                                                                                                                                                                                                                                                                                                                                           | Assumption (A145)                                                                    |
| Before the user answers, the import says each possible answer for the 2 plots, with the plots after it, their area and shape, and which plot is gone. It uses the rules of the change itself, so the user gets what was shown. It also says which answer applies now.                                                                                                                                                              | Domain expert (Q122)                                                                 |
| The answers are offered in this order: the larger plot keeps the land, the smaller one keeps it, join the 2, leave out the smaller one, leave out the larger one.                                                                                                                                                                                                                                                                  | Domain expert (Q122)                                                                 |
| An answer that gives the same land as one before it is not offered. A draft without a file offers none that leaves a plot out.                                                                                                                                                                                                                                                                                                     | Assumption (A155, A142)                                                              |
| Overlaps are solved one after another, those to solve first and the largest first.                                                                                                                                                                                                                                                                                                                                                 | Domain expert (Q123)                                                                 |
| The import says which plots the user joined because they overlapped. A join can only be taken back with Undo.                                                                                                                                                                                                                                                                                                                      | Assumption (A156)                                                                    |
| The import says whether the user changed something: whether the draft differs from how it started, without what the import fixed itself. In a draft without a file, only then is there something to save.                                                                                                                                                                                                                          | Assumption (A157)                                                                    |
| A new file is matched by the shapes as drawn. What changed is worked out after the overlaps are solved.                                                                                                                                                                                                                                                                                                                            | Assumption (A143)                                                                    |
| When 1 of 2 matched plots has the shared land in the current revision, it keeps it again, and the user is not asked.                                                                                                                                                                                                                                                                                                               | Domain expert (Q115)                                                                 |
| A draft has the total area of its plots, worked out as for a revision, with shared land counted once while an overlap is not solved yet. It has none while there is no plot, or while a plot has an open defect.                                                                                                                                                                                                                   | DDD review, from Q28; Assumption (A64)                                               |
| The plots of an import have at most the area limit together, with shared land counted once. The area limit is a setting of the platform, 10,000 ha to start. The number of shapes has no limit, and neither has the land that the file holds beside the plots.                                                                                                                                                                     | Domain expert (Q116, Q117)                                                           |
| A choice of plots that makes their land larger, and larger than the area limit, is refused as a whole: accepting outlines, marking shapes as plots, joining points into a plot, or choosing another shape for a plot. The draft stays as it was. The refusal says how large the land would be, and the area limit.                                                                                                                 | Domain expert (Q117); Assumption (A151)                                              |
| While the user ticks plots, before they choose them, the import says whether the ticked plots have more land together than the area limit, with both figures. It is the same measure and the same limit. Ticks that make no plot, such as points, do not count. Nothing changes in the draft, and the user can still go on, which is then refused as above.                                                                        | Lisa, 30 Dec 2026                                                                    |
| Land beyond the area limit that the user did not choose in 1 of these ways stops the confirmation until enough of it is left out. It comes from the plots that a corrected file takes itself, from a fix to a boundary, or from Undo and Redo.                                                                                                                                                                                     | Assumption (A152)                                                                    |
| A plot with an open defect is not measured, because its land is not known yet. It counts as soon as the defect is resolved.                                                                                                                                                                                                                                                                                                        | Follows from A64                                                                     |
| A draft from the current revision is not checked against the area limit, because its plots do not change. So a site that is saved already can still be edited, also when the area limit becomes lower.                                                                                                                                                                                                                             | Lisa, 30 Dec 2026; Assumption (A153)                                                 |
| Up to 1 m² of shared land is an error of drawing. It is not shown as an overlap, and it makes no match.                                                                                                                                                                                                                                                                                                                            | Assumption (A30)                                                                     |
| When the file states an area for a shape, the review shows it next to the measured area. It is information only.                                                                                                                                                                                                                                                                                                                   | DDD review (A16)                                                                     |
| The user may give a width to a road, stream or canal drawn as a line.                                                                                                                                                                                                                                                                                                                                                              | Domain expert (Q23)                                                                  |
| Corners do not move in phase 5.                                                                                                                                                                                                                                                                                                                                                                                                    | Domain expert (Q19)                                                                  |
| A file that cannot be read, or that holds no usable shape, is rejected and makes no draft. Any point, line or area is usable.                                                                                                                                                                                                                                                                                                      | Domain expert (Q10, Q29); "usable" is DDD review (A17)                               |
| A draft from a file cannot be confirmed until its boundary is done: it has a plot, no area or plot is to be fixed, and no overlap is to be solved. The user can leave out an area instead of fixing it. An obstacle with an open defect or without a type stops it too. A match never stops it.                                                                                                                                    | Domain expert (Q101, Q112); DDD review, from B12, Q7, Q19 and Q26; Assumption (A106) |
| A draft without a file cannot be confirmed either while an overlap is to be solved.                                                                                                                                                                                                                                                                                                                                                | Domain expert (Q112); Assumption (A141, A142)                                        |
| The import states its readiness: the blockers that stop the confirmation and the notices that do not. The domain works it out again after every change, and confirming refuses with the same blockers.                                                                                                                                                                                                                             | Domain expert (Q46)                                                                  |
| The import also states its progress, so that the user can stop and go on later: the areas to fix first, the plots to fix, each by its place, whether the boundary is done, whether the obstacles are checked, the questions open and answered, and whether it is ready to confirm. The domain works it out, and it names no screen.                                                                                                | DDD review (canvas)                                                                  |
| A question is an open defect in an obstacle. An open defect in a plot is no question: the plot is listed as a plot to fix. A match is no question either. An answered question stays counted as answered.                                                                                                                                                                                                                          | DDD review (canvas); Assumption (A62, A106)                                          |
| The user says when the obstacles are checked, also when there is none. A plot that is added, removed or drawn differently means that they are to be checked again. Nothing else that the user did is reset.                                                                                                                                                                                                                        | DDD review (canvas); Assumption (A61)                                                |
| The notices are: shapes not marked, which are left out; the unmarked pieces of a split plot; areas beside a matched plot that were not added; lines to check; joined plots not accepted; and plots and obstacles removed.                                                                                                                                                                                                          | Domain expert (Q46, Q48, Q55, Q102); Assumption (A123)                               |
| A joined plot that is not accepted does not stop the confirmation. It is left out like any unmarked shape, and shown as a notice.                                                                                                                                                                                                                                                                                                  | Domain expert (Q47)                                                                  |
| A plot joined from a file of only points is named when it is joined, as a plot without a name in the file is, so its name stays when the user accepts it.                                                                                                                                                                                                                                                                          | Domain expert (Q57)                                                                  |
| A draft from an older revision is a blocker too.                                                                                                                                                                                                                                                                                                                                                                                   | DDD review (A36)                                                                     |
| When the project has a site, the review shows which plots and obstacles are added, removed, corrected or unchanged against the current revision.                                                                                                                                                                                                                                                                                   | DDD review; domain expert (Q24)                                                      |
| A changed name or fact also counts as corrected.                                                                                                                                                                                                                                                                                                                                                                                   | Assumption (A26)                                                                     |
| A shape identical to one in the current revision matches it automatically. It starts marked as what it is there, with its name and facts.                                                                                                                                                                                                                                                                                          | Domain expert (Q24, Q38)                                                             |
| The import takes each clear match itself, when the draft starts and after a fix to a shape. No match waits for an answer. Plots come before obstacles.                                                                                                                                                                                                                                                                             | Assumption (A106)                                                                    |
| The likeliest shape wins: the one with the largest shared area, divided by the area that the 2 cover together. This holds for a plot, and for an obstacle drawn as an area.                                                                                                                                                                                                                                                        | Assumption (A106, A118)                                                              |
| For a plot in the current revision without an identical shape, the likeliest single area or suggested outline, joined ones too, is taken as that plot, corrected, if it covers at least half of the plot.                                                                                                                                                                                                                          | Domain expert (Q24, Q31, Q65); Assumption (A106)                                     |
| The user can change a match: choose another shape, or say that the shape is new. That is 1 change.                                                                                                                                                                                                                                                                                                                                 | Assumption (A107)                                                                    |
| A shape that loses its match is new. It takes its name from the file, and an obstacle takes the type that its name stands for, or has none yet. The import takes no other match for that plot or obstacle.                                                                                                                                                                                                                         | Assumption (A114)                                                                    |
| The import says which matches it took, by name, with what changed. For a plot whose shape changed, that is the old and the new area.                                                                                                                                                                                                                                                                                               | Assumption (A108)                                                                    |
| When no plot of the file matches a plot of the current revision as the draft starts, the import says that it is different land. This stays so for the draft.                                                                                                                                                                                                                                                                       | Assumption (A109, A116)                                                              |
| When no single area and no outline covers half of a plot, but the pieces it is split into together cover at least half, the largest piece is taken. A piece is a shape that shares more than 1 m² with the plot.                                                                                                                                                                                                                   | Domain expert (Q31, Q65, Q67); Assumption (A112); the 1 m² is A30                    |
| Otherwise nothing is taken for the plot, or for an obstacle drawn as an area that no shape covers by half. It shows as removed, and from there the user can still choose any shape that can be chosen, also 1 that covers less than half.                                                                                                                                                                                          | Domain expert (Q55, Q65); DDD review (A38)                                           |
| When a plot splits, the other pieces are new. When plots merge, the ID that is not kept is shown as removed.                                                                                                                                                                                                                                                                                                                       | Domain expert (Q31)                                                                  |
| When a plot splits, the review names the plot and all its pieces with their areas, the largest first, so that the user can choose the piece that keeps the ID. It does this only for a plot that is matched, but not by an identical shape. The notice counts only the pieces that are not marked, so that no land is lost unnoticed, and does not stop the confirmation.                                                          | DDD review (A35, A63)                                                                |
| For an obstacle drawn as a line, the nearest line is taken, and for 1 drawn as a point the nearest point, within 10 m. Between 2 lines, the largest distance counts. The type comes from the obstacle.                                                                                                                                                                                                                             | Domain expert (Q39)                                                                  |
| For an obstacle drawn as an area, the likeliest area is taken, if it covers at least half of the obstacle.                                                                                                                                                                                                                                                                                                                         | Domain expert (Q39, Q65)                                                             |
| In an import from a file, an obstacle of the current revision that was added by hand is kept when it is on the new land, and dropped when it is not. No question is asked.                                                                                                                                                                                                                                                         | Domain expert (Q88)                                                                  |
| It is on the new land when it lies inside a plot of the import, across its edge, or within the largest default setback of it, or within its own setback if that is larger. This is worked out again when the plots change.                                                                                                                                                                                                         | Assumption (A80, A127)                                                               |
| A kept obstacle keeps its ID, its shape, its name and its facts. The user can remove it.                                                                                                                                                                                                                                                                                                                                           | Assumption (A83); follows from Q24                                                   |
| A shape in the file is matched with an obstacle added by hand as with any other. If the user says that the shape is new, the one added by hand is kept or dropped by the rule above.                                                                                                                                                                                                                                               | Assumption (A82, A110)                                                               |
| A dropped obstacle shows as removed in what the confirmation changes. The change says that it was dropped, and the import says how many were. So the user can tell it from one that the new file no longer has. An obstacle from an earlier file that is missing from the new one also shows as removed, as before.                                                                                                                | Assumption (A83); domain expert (Q55)                                                |
| A corrected plot drawn with a shape that can only be left out is not taken as the match, so the old plot shows as removed unless the user fixes the file and imports it again.                                                                                                                                                                                                                                                     | Domain expert (Q56)                                                                  |
| When the user chooses another shape for a plot or obstacle, only the shapes that can be it are listed. Not listed are a point for a plot, joined points for an obstacle, another kind, no shared land, further than 10 m, and a shape that can only be left out.                                                                                                                                                                   | Assumption (A38)                                                                     |
| A plot may be drawn as a line in the new file. Plots are matched before obstacles drawn as areas.                                                                                                                                                                                                                                                                                                                                  | Assumption (A28)                                                                     |
| A plot or an obstacle is matched by at most 1 shape, so no ID is used twice in a revision.                                                                                                                                                                                                                                                                                                                                         | Domain expert (Q31)                                                                  |
| When a match is taken or confirmed, the shape is marked as what it is in the current revision. An obstacle takes the type, height, canopy width, width and voltage it has there.                                                                                                                                                                                                                                                   | Domain expert (Q38); DDD review                                                      |
| A matched shape also takes the own setback that its plot or obstacle has there.                                                                                                                                                                                                                                                                                                                                                    | Assumption (A126)                                                                    |
| A matched plot or obstacle also keeps its name.                                                                                                                                                                                                                                                                                                                                                                                    | DDD review (A20)                                                                     |
| Confirming a draft makes 1 site revision, however many shapes it changes.                                                                                                                                                                                                                                                                                                                                                          | Domain expert (Q13, A8)                                                              |
| A draft that started from an older revision than the current one cannot be confirmed.                                                                                                                                                                                                                                                                                                                                              | DDD review, on the pattern of ADR 031; domain expert (Q61)                           |

- **Identity:** `SiteImportId` (`simp_`), from the architecture.
- **Consistency boundary:** 1 import with its draft shapes. Confirming changes the import, the site and its new revision in 1 transaction. This is the only exception to 1 aggregate per transaction: the user waits for the result, and all 3 belong to this context.
- **At most 1 change in progress per project** ([ADR 043](../../adr/043-one-change-in-progress-per-project.md)): the rule spans imports, so no single import can check it. Like the limit of 1 site per project, it sits in 1 domain policy, used when an import starts, with a guard in the database against 2 starts at the same moment. It counts per project, because a first import has no site yet.
- **Draft from the current revision:** each shape starts marked, with its facts, and matched as identical, so it keeps its ID. Nothing is left to mark, repair or match. An obstacle added there has no match, so it gets a new ID.
- **Obstacles added by hand in an import from a file:** the draft holds them beside the shapes of the file, so the user reviews 1 list. The file itself is kept as it was uploaded.
- **Method of sourcing:** KML and KMZ in phase 5. DXF, drawing plots by hand and DWG are in the backlog (Q21, [ADR 038](../../adr/038-site-import-takes-kml-and-kmz-first.md)) and end in the same draft, so Site does not change.
- **Matching:** the import takes each clear match, and the user can change it. Site receives the confirmed plots and obstacles with their IDs, and gives a new ID to each one without a match.
- **A plot without a match:** on importing again, it shows in the notice of what the confirmation removes (Q55). A shape that is matched is marked, so a plot cannot disappear only because nobody marked its shape.
- **1 step for a corrected file:** which steps the screen shows follows from the draft, as before. A corrected file has 1, the check. Something may still need the user there: a boundary with an open defect, an obstacle with an open defect, or an obstacle with no type. The check leads to each.
- **What the user decided about a match** is read from the user's changes, which the import keeps until it is closed. So a later fix does not take the match again (A114), Undo puts back what was before, and nothing more is stored.
- **Suggested outlines:** a domain service finds them in the shapes of the file, because an outline can be made of many draft shapes. There is no new aggregate: accepting 1 marks an area as a plot, or adds 1 joined draft shape.
- **Overlaps:** the import keeps only the user's answers: which 2 plots, and which of them keeps the land. What is shared, what is a strip and what each plot is then are worked out from the shapes as drawn, each time. So nothing is stale when a mark or a boundary changes, and the file stays as it was uploaded. The possible answers for 2 plots are worked out the same way, only when they are asked for, and never stored. Which plots were joined is read from the user's changes.
- **Joined plots and suggested outlines:** land that touches or overlaps is already suggested as 1 outline (Q72). So an overlap arises when the user marks the parts by hand, when the parts are matched with plots of the current revision (A113), or in a site that was saved before the rule.
- **Auto mode:** a domain service reads the draft and gives the suggestion each time it is asked, so nothing more is stored. The word list is data that the system holds, the same for every tenant, like the default setbacks.
- **Draft plot from points:** the points stay in the draft as uploaded, and the joined shape refers to them. If the user never accepts it, it is left out like any unmarked shape.

### What the user did, and what is left

Status: Agreed, 24 Dec 2026, Arun Patra

```mermaid
classDiagram
    direction TB
    namespace SiteContext {
        class SiteImport {
            <<aggregate root>>
            SiteImportId id
            undo()
            redo()
            areaOfPlots()
            checkObstacles()
            progress()
        }
        class DraftChange {
            <<value object>>
            what the user did
            what it touched, before and after
            done or undone
        }
        class ImportProgress {
            <<value object>>
            boundary done: yes or no
            obstacles suggested: yes or no
            obstacles checked: yes or no
            questions open: obstacles by place
            questions answered: count
            ready to confirm: yes or no
        }
        class AreaToFix {
            <<value object>>
            draft shape by place
        }
        class PlotToFix {
            <<value object>>
            draft shape by place
        }
        class SuggestedOutline {
            <<value object>>
            area in m²
        }
        class SplitPlot {
            <<value object>>
            PlotId id
            name
        }
        class Piece {
            <<value object>>
            draft shape by place
            area in m²
            share of the plot it covers
            matched with the plot: yes or no
            mark: plot, obstacle or left out [0..1]
        }
    }
    SiteImport "1" *-- "0..*" DraftChange : keeps in order
    SiteImport ..> ImportProgress : works out
    ImportProgress --> "0..*" AreaToFix : lists first
    ImportProgress --> "0..*" PlotToFix : lists
    SiteImport --> "0..*" SuggestedOutline : suggests
    SiteImport ..> SplitPlot : finds against a revision
    SplitPlot --> "2..*" Piece : is drawn as
```

The rules are in the table above. This diagram shows what the review needs to lead the user step by step ([issue 81](https://github.com/rensaar/solarlayout-groundmount/issues/81)).

- **Undo and Redo:** the changes live inside the import, so they last when the user closes the page. A change never holds a copy of the draft: a file can have more than 15,000 shapes, and 1 change often touches 1 of them. The changes are no longer needed once the import is confirmed or discarded.
- **Progress:** it holds facts about the draft. Which step to show, and which steps can be opened, follows from them on the screen.
- **Progress is for a draft from a file.** A draft from the current revision has no steps: it changes names, facts, setbacks and obstacles (Q36, Q87, Q103), and solves overlaps (A142), and `changesAgainst(revision)` says what changed. Undo and Redo work in both.

## Setbacks and the buildable-area preview

Status: Agreed, 30 Dec 2026, Arun Patra

```mermaid
classDiagram
  direction LR
  namespace SiteContext {
    class SetbackRules {
      <<domain policy>>
      plotSetback(given or none) SiteSetback
      setbackOf(plot or obstacle, plot setback) SiteSetback
      defaultFor(obstacle type) distance
    }
    class LineSetbacks {
      <<domain policy>>
      standardVoltages(AC or DC)
      assumedVoltage(AC or DC) [0..1]
      voltageToCheck(obstacle type) [0..1]
    }
    class DefaultSetback {
      <<value object>>
      applies to
      line voltage in V [0..1]
      line current: AC or DC [0..1]
      distance in m
      assumed when not known: yes or no
    }
    class SiteSetback {
      <<value object>>
      distance in m
      from: its own, the site, or the default
      distance without its own, in m
    }
    class SiteRevision {
      <<aggregate root>>
      SiteId and number
    }
    class SiteImport {
      <<aggregate root>>
      readiness()
    }
    class ObstacleType {
      <<value object>>
      kind
      line voltage: in V, or not known [0..1]
      line current: AC or DC [0..1]
    }
    class BuildableAreaPreview {
      <<read model>>
      area in m²
      shapes
    }
  }
  SetbackRules ..> ObstacleType : reads
  SetbackRules ..> SiteSetback : gives
  SetbackRules --> "1..*" DefaultSetback : looks up
  SetbackRules --> "1" LineSetbacks : for transmission lines
  BuildableAreaPreview ..> SiteRevision : of 1 revision
  BuildableAreaPreview ..> SiteImport : or of 1 draft that is ready to be saved
  BuildableAreaPreview ..> SetbackRules : applies the site's setbacks
```

| Rule (invariant)                                                                                                                                                                                                                                                                                | Comes from                                            |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| The system always has a default setback. It depends on the obstacle's type, and for a line on its voltage.                                                                                                                                                                                      | Domain expert (Q1)                                    |
| The site's setback of a plot is its own setback, or else the plot setback, or else the default. The site's setback of an obstacle is its own setback, or else the default. The user sees it for each plot and obstacle, with where it comes from.                                               | Domain expert (Q103, Q108, Q109)                      |
| Every design starts with the site's setbacks. A design can change one for itself, and the site stays as it is.                                                                                                                                                                                  | Domain expert (Q1b, Q104)                             |
| A line's default setback comes from its right-of-way: half the width, measured from the centreline. It is not a strip stored on the site.                                                                                                                                                       | Domain expert (Q9, Q15)                               |
| A voltage that is not in the table takes the setback of the next higher voltage in the table.                                                                                                                                                                                                   | Domain expert (Q22)                                   |
| The user chooses a line's voltage from the standard voltages, which are those in the table for its kind, AC or DC, or gives another one.                                                                                                                                                        | Domain expert (Q107)                                  |
| That next higher voltage is of the same kind, AC or DC.                                                                                                                                                                                                                                         | Domain expert (Q34)                                   |
| An AC line whose voltage is not known is taken as 132 kV, so its default setback is 13.5 m. It is shown as assumed, for the user to check, until the user gives the voltage.                                                                                                                    | Domain expert (Q105)                                  |
| A DC line whose voltage is not known takes the largest DC setback in the table, 34.5 m, and is flagged in the same way.                                                                                                                                                                         | Assumption (A128)                                     |
| A line above the highest voltage of its kind takes the largest AC setback in the table, 44.5 m, and is flagged for the user to check.                                                                                                                                                           | DDD review (A22)                                      |
| The boundary setback applies along the outer edge of the plots and along the edge of each hole. It does not apply between plots that touch, overlap or lie within 1 m of each other.                                                                                                            | Domain expert (Q27, Q30)                              |
| Each part of the outer edge, and each hole, takes the setback of its own plot. Where edges of 2 plots coincide, the larger one applies. So it does on a piece of the edge that runs across a gap between plots (up to 1 m): it takes the larger setback of the plots that the gap lies between. | Assumption (A129)                                     |
| A setback is a distance from its part of the edge, whoever's land lies there. So it can reach into the plot beside it, near the place where the 2 meet.                                                                                                                                         | Domain expert (Q111)                                  |
| For a road, stream or canal drawn as a line, the setback is measured from the line. A width that the user gives is added first, half on each side.                                                                                                                                              | Domain expert (Q23); half is A14                      |
| For a tree that is a point, half the canopy width is added first, around the point. So the ground under the canopy is left out.                                                                                                                                                                 | Domain expert (Q98); half is A103                     |
| The default distances and the assumed voltage are seed data, not constants.                                                                                                                                                                                                                     | Domain expert (Q15); the voltage is Assumption (A130) |
| The preview uses the site's setbacks. It is not stored, and it is not a design.                                                                                                                                                                                                                 | Domain expert (Q5, Q103)                              |
| The preview is the land inside the plots, with shared land counted once, less the boundary setback, and less each obstacle with its setback.                                                                                                                                                    | DDD review; domain expert (Q27, Q28, Q30)             |
| A draft has a preview too: of the plots and obstacles, with their setbacks, as they would be saved now. It is the same rule, so a draft that is saved without another change gives the same number.                                                                                             | Domain expert (Q120, Q121)                            |
| A draft has no preview while something stops it from being saved, such as an open defect on a plot, or an obstacle without a type. Its readiness says what.                                                                                                                                     | Assumption (A154)                                     |

- **The distances** are in [interview.md](interview.md#default-setbacks-q15-q22), with their sources. The plot boundary is 6 m since Q108.
- **Where they live:** Detailed Design needs these defaults too, so they may move in phase 7.
- **The final buildable area** belongs to the design. It is known only after the shadow analysis, which leaves out the ground that is shaded by what has a height (Q94, Q99). A transmission line's shadow does not count (Q81). It is not modelled here.
- **Changed defaults:** the preview is not stored, so it follows the table as soon as the table changes. A plot setback and an own setback do not follow the table.
- **In a draft:** the preview shows in the last step of an import, when a corrected file is checked, and in Edit site. It is worked out again after each change. On the map, the ground that it leaves out around an obstacle is what is kept free there, also around a point such as a water tank.
- **Between plots within 1 m:** the gap itself belongs to no plot, so it is not part of the preview.
- **An assumed voltage is never stored.** The line's voltage stays "not known". When the user confirms 132 kV, the line gets that voltage like any other, and the flag is gone.
- **Flagged lines:** the flag follows from the voltage and the table, so it is not stored. It says why: the voltage is not known, or is above the highest of its kind in the table. It shows in the review, in the obstacle list and with the preview.

Site also gives a default per obstacle type for whether a cable may cross (Q8, Q15). Nothing in phase 5 uses it, so it is not drawn. It is recorded with O1 and is added when Detailed Design needs it.

## What a design pins

Status: Agreed, 17 Dec 2026, Arun Patra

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

| Rule (invariant)                                                         | Comes from              |
| ------------------------------------------------------------------------ | ----------------------- |
| A design keeps its site revision until the user moves it to a newer one. | Domain expert (B5, Q25) |
| A new site revision never changes a design that pins an older one.       | Domain expert (Q25)     |
| A new contour survey does not make a new site revision.                  | Domain expert (Q2)      |
| A design also keeps the contour version it used.                         | Proposed (A1)           |

- **What a design takes:** 1 pinned site revision, held as its `SiteId` and number, with its plots and its obstacles with their type and the facts that it takes, such as a height, a canopy width or a line voltage. The shadow is worked out in the design (Q94, A98). It starts with the site's setback of each plot and obstacle (Q104). The setbacks used, crossings, plot choice and the final buildable area are decided in the design (O1, Q99).
- **Moving a design to a newer revision:** Detailed Design owns the move and its impact report (Q25, O1). Site makes the report possible, because a plot's ID means the same land in both revisions.
- **DesignContext:** Detailed Design, the first design consumer (Q3), modelled in phase 7. This model does not define it.
- **`OwnerOpen_O2` is not a context.** It marks that the owner of Contour, Site or Terrain, is open (O2).
- **Not ruled out:** pre-bid work is a backlog, not dropped (B16, Q14, [ADR 037](../../adr/037-detailed-design-before-pre-bid-estimation.md)). It needs the area of each plot and the centroid, and both are in the model.
