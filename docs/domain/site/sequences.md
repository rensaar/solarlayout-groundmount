# Site: sequences

The key flows of Site: who asks for what, which aggregate decides, and what other contexts learn.

## Import a KMZ and create the site

Status: Agreed, 30 Dec 2026, Arun Patra

- **Trigger:** an engineer uploads a KML or KMZ file to a project that has no site.
- **Outcome:** the project has a site at revision 1, or the engineer knows why the file was not accepted.

```mermaid
sequenceDiagram
  autonumber
  actor Engineer
  participant Web as Web app
  participant UC as Use case
  participant File as KML and KMZ reader
  participant Imp as SiteImport
  participant Site as Site
  participant Rev as SiteRevision
  participant Prj as Project context
  Engineer->>Web: choose a file
  Web->>UC: start an import for the project
  UC->>Prj: does the project exist?
  Prj-->>UC: yes
  UC->>File: read the stored file
  alt unreadable, or no usable shape
    File-->>UC: cannot be used, with the reason
    UC-->>Web: rejected, no draft is made
    Web-->>Engineer: what is wrong and what to do
  else at least 1 usable shape
    File-->>UC: the shapes as uploaded, and what is not shown
    UC->>Imp: start a draft from the shapes
    Imp->>Imp: in areas, remove loops up to 1 m², cut crossing holes and mark the other defects
    opt only points
      Imp->>Imp: join them in file order into 1 draft plot
    end
    Imp->>Imp: suggest the outer boundary of each piece of land
    Imp-->>UC: draft with repairs, open defects and suggested outlines
    UC-->>Web: draft
    Web-->>Engineer: the raw file on the map, defects on top
    loop until the engineer is ready
      Engineer->>Web: accept suggested outlines, mark shapes,<br/>select points to join,<br/>resolve a defect, undo a repair, solve an overlap of 2 plots,<br/>give the plot setback,<br/>or undo and redo a change
      Web->>UC: acceptOutlines, mark, joinPoints, resolve, undoRepair, joinPlots,<br/>keepSharedLand, givePlotSetback,<br/>undo or redo
      UC->>Imp: acceptOutlines, mark, joinPoints, resolve, undoRepair, joinPlots,<br/>keepSharedLand, givePlotSetback,<br/>undo or redo
      opt the choice makes the land larger, and larger than the area limit
        Imp-->>Engineer: refused, with the area of the land and the limit,<br/>and the draft stays as it was
      end
      opt a line is marked as a plot
        Imp->>Imp: close a gap up to 100 m, then check the boundary for loops
      end
      opt an area that may be a boundary is fixed
          Imp->>Imp: suggest the outer boundaries again
      end
      opt 2 plots overlap
          Imp->>Imp: give each strip to the larger plot,<br/>and find what the engineer has to solve
      end
      opt the boundary is done
        Imp-->>Web: the obstacles that the names stand for
        Engineer->>Web: accept suggested obstacles, give a type, facts and a setback,<br/>or say that the obstacles are checked
        Web->>UC: acceptObstacles, mark, describe or checkObstacles
        UC->>Imp: acceptObstacles, mark, describe or checkObstacles
      end
      Imp-->>Engineer: the updated draft, with repairs and open defects,<br/>what is done and what is left to do
    end
    Web-->>Engineer: how many shapes nobody has marked
    Engineer->>Web: confirm
    Web->>UC: confirm the draft
    UC->>Imp: confirm()
    alt the draft is not ready
      Imp-->>UC: refused, with each reason
      UC-->>Engineer: what is left to resolve
    else the project already has a site
      UC-->>Engineer: refused, the project has a site
    else the rules hold
      UC->>Site: create from the confirmed shapes
      Site->>Rev: create revision 1
      Rev-->>UC: site at revision 1
      UC-->>Web: site
      Web-->>Engineer: plots, areas, obstacles and the preview
    end
  end
```

| Step | Rule checked                                                                                                                                                                                                            | Comes from                    |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| 3    | The project belongs to the engineer's tenant.                                                                                                                                                                           | Root rule, tenant isolation   |
| 6    | Only an unreadable file, or one with no usable shape, is rejected.                                                                                                                                                      | Q10                           |
| 11   | In areas, loops up to 1 m² are removed, and holes that cross the outer edge are cut there, automatically. The rest is left to the user.                                                                                 | Q33, Q40, Q44                 |
| 12   | Points are joined in file order. The draft plot has a warning, and the engineer accepts it, selects other points or leaves them out.                                                                                    | Q29, A18                      |
| 13   | Land drawn within 1 m is suggested as 1 outer boundary, and so is each clean area that stands alone, and each closed line that holds other areas or lines, largest first. None is marked until the engineer accepts it. | Q68, Q69, Q72, Q76, A44       |
| 16   | The engineer sees what was uploaded, and each repair, before anything is confirmed.                                                                                                                                     | Q10, Q17, Q18                 |
| 19   | The site has 1 setback for all its plots. It is the default, 6 m, until the engineer gives another.                                                                                                                     | Q108, Q109                    |
| 20   | Accepting outlines, marking shapes and joining points are choices of land. One that brings too much land is refused as a whole. One that makes the land smaller is accepted.                                            | Q117, A151                    |
| 21   | A line is checked for a gap only when it is marked as a plot. A gap up to 100 m is closed, and the closed boundary is checked for loops.                                                                                | Q18, Q40                      |
| 22   | A fix to an area that may be a boundary finds the outlines again. Plots that the engineer accepted stay plots.                                                                                                          | A48, A55                      |
| 23   | An overlap of at most 1 m wide on average is fixed by the import. A wider one is for the engineer: join the 2 plots, say which keeps the shared land, or leave 1 out.                                                   | Q112, Q113, A135 to A138      |
| 24   | The domain says when the boundary is done: there is a plot, no area or plot is to be fixed, and no overlap is to be solved. The screen reads it.                                                                        | A56, A64                      |
| 25   | A name can stand for an obstacle. None is marked until the engineer accepts it.                                                                                                                                         | A67, Q82                      |
| 25   | A plot that changes later means that the obstacles are to be checked again.                                                                                                                                             | A61                           |
| 27   | Another voltage of a line, or another type of an obstacle, removes the setback that the engineer gave it, and the default applies. The engineer is told when a line loses it.                                           | Q106, A125, A131              |
| 28   | A draft that is ready to be saved also shows its buildable-area preview, worked out again after each change.                                                                                                            | Q120, Q121, A154              |
| 29   | A shape that is not marked is left out. 1 quiet line says how many there are, and leads to them.                                                                                                                        | Q26, Q102, A123               |
| 32   | Each obstacle has its type, no used shape has an open defect, there is at least 1 plot, no plots overlap, and the plots do not have too much land. A line's voltage may be "not known".                                 | B12, Q7, Q19, Q35, Q112, Q117 |
| 35   | At most 1 site per project.                                                                                                                                                                                             | Q6                            |

## Import again while a design uses the site

Status: Agreed, 30 Dec 2026, Arun Patra

- **Trigger:** an engineer uploads a corrected file for a project that has a site.
- **Outcome:** the site has a new revision, in which a corrected plot keeps its ID, after 1 check. A design that pins the earlier revision does not change.

```mermaid
sequenceDiagram
  autonumber
  actor Engineer
  participant UC as Use case
  participant Imp as SiteImport
  participant Site as Site
  participant Rev as SiteRevision
  participant Des as Detailed Design
  Note over Des: pins revision 1
  Engineer->>UC: import a corrected file
  UC->>Rev: read revision 1
  Rev-->>UC: its plots and obstacles
  UC->>Imp: start a draft from revision 1, with its plot setback
  Imp->>Imp: take each clear match and mark its shape,<br/>keep the obstacles added by hand that are on the new land
  alt no plot matches
    Imp-->>Engineer: it is different land
    Note over Engineer,Imp: The steps of a first import follow, as in the first flow.
  else at least 1 plot matches
    Imp->>Imp: take the suggested plots, then the suggested obstacles
  end
  Imp->>Imp: give each strip that 2 plots share to 1 of them,<br/>and find what the engineer has to solve
  Imp-->>Engineer: what is corrected, added and removed, by name, with the old and the new area of a plot,<br/>which areas beside a plot were not added, and which obstacles added by hand are kept or dropped
  opt a match is wrong
    alt another shape is the plot or obstacle
      Engineer->>UC: choose the other shape
      UC->>Imp: confirmMatch(shape)
      opt the other shape makes the land larger, and larger than the area limit
        Imp-->>Engineer: refused, with the area of the land and the limit,<br/>and the draft stays as it was
      end
    else the shape is new
      Engineer->>UC: say that it is new
      UC->>Imp: markAsNew(shape)
    end
  end
  opt a boundary or an obstacle has an open defect, or an obstacle has no type
    Imp-->>Engineer: what is to be fixed, first
    Engineer->>UC: choose how to fix it, or give the type
    UC->>Imp: resolve(shape, choice) or describe(shape, name and facts)
  end
  opt 2 plots overlap by more than a strip
      Engineer->>UC: join them, or say which one keeps the shared land
      UC->>Imp: joinPlots(2 plots) or keepSharedLand(plot, other plot)
  end
  opt an added plot or obstacle does not belong to the site
    Engineer->>UC: leave it out
    UC->>Imp: mark(shape, left out)
  end
  opt a kept obstacle is no longer there
    Engineer->>UC: remove it
    UC->>Imp: removeObstacle(obstacle)
  end
  opt the plot setback is to change
    Engineer->>UC: give another one
    UC->>Imp: givePlotSetback(distance)
  end
  Engineer->>UC: confirm the draft
  UC->>Imp: confirm()
  alt the site has moved past revision 1
    UC-->>Engineer: refused, start again
  else the draft is not ready, as with too much land
    UC-->>Engineer: refused, with each reason
  else ready, and still at revision 1
    UC->>Site: revise(plots, obstacles, source)
    Site->>Rev: create revision 2, matched shapes keep their IDs
    Rev-->>UC: revision 2
    UC-->>Engineer: site at revision 2
  end
  Des->>UC: read revision 1
  UC-->>Des: revision 1, unchanged
  Note over Des: moves only when the user asks
```

| Step     | Rule checked                                                                                                                                                                                                                                                                                                                     | Comes from                               |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| 4        | The site keeps its plot setback, and a new plot follows it.                                                                                                                                                                                                                                                                      | Q110, A133                               |
| 5        | An identical shape matches. Otherwise the likeliest shape is taken, an area only when it, or the pieces of a split plot together, cover at least half of the current one, and a line or a point only within 10 m. An ID goes to at most 1 shape. A matched shape is marked, with its name, its facts and its own setback (A126). | Q24, Q31, Q38, Q39, Q65, Q67, A106, A112 |
| 5        | An obstacle added by hand is kept when it is on the new land, and dropped when it is not, without a question. It is worked out again when the plots change.                                                                                                                                                                      | Q88, A80, A91                            |
| 6        | It is different land when no plot matches.                                                                                                                                                                                                                                                                                       | A109, A116                               |
| 7        | An outline and an area inside it are never both taken, so 2 plots that touch stay 2, and a joined plot stays 1.                                                                                                                                                                                                                  | A111, A113, A117                         |
| 8        | The larger plot keeps a strip of at most 1 m wide on average. A plot that has the shared land in revision 1 keeps it again, and the engineer is not asked.                                                                                                                                                                       | Q113, A144                               |
| 9        | The engineer sees what changed against the current revision. No plot disappears without the engineer seeing it.                                                                                                                                                                                                                  | DDD review, Q24, Q26, A108               |
| 10 to 14 | The engineer can change a match. The shape that loses it is new, with its name from the file.                                                                                                                                                                                                                                    | A107, A114                               |
| 12       | Another shape for a plot is a choice of land. One that brings too much land is refused as a whole.                                                                                                                                                                                                                               | Q117, A151                               |
| 15 to 17 | What needs the engineer comes first, and nothing is saved before it is answered. An area to be fixed can be left out.                                                                                                                                                                                                            | Q101, A62, B12, Q19                      |
| 18, 19   | The draft cannot be confirmed while 2 plots overlap by more than a strip. The new file was matched by the shapes as drawn, so each plot keeps its ID.                                                                                                                                                                            | Q112, A143                               |
| 20, 21   | The engineer can leave out each plot and obstacle.                                                                                                                                                                                                                                                                               | A111                                     |
| 22, 23   | The engineer can remove a kept obstacle. Undo brings it back.                                                                                                                                                                                                                                                                    | A83, Q78                                 |
| 24, 25   | A changed plot setback is 1 change of the site, with the old and the new distance. The plots that follow it are not corrected.                                                                                                                                                                                                   | Q108, A134                               |
| 25       | A draft that is ready to be saved also shows its buildable-area preview, worked out again after each change.                                                                                                                                                                                                                     | Q120, Q121, A154                         |
| 28       | A draft from an older revision cannot be confirmed.                                                                                                                                                                                                                                                                              | DDD review, ADR 031                      |
| 29       | A corrected file with too much land starts, but it is not saved until the engineer leaves out enough, as in steps 20 and 21.                                                                                                                                                                                                     | Q117, A152                               |
| 30       | The next revision is the current number plus 1.                                                                                                                                                                                                                                                                                  | DDD review, B4                           |
| 31       | A plot or an obstacle keeps its ID when a shape is matched with it.                                                                                                                                                                                                                                                              | Q24, A106                                |
| 35       | A revision never changes, and the design keeps the one it pins.                                                                                                                                                                                                                                                                  | B4, B5, Q25                              |

Detailed Design arrives in phase 7. Until then nothing pins a revision, and this flow shows what Site must already guarantee.

## Change a voltage without a file

Status: Agreed, 29 Dec 2026, Arun Patra

- **Trigger:** the utility confirms the voltage of a line that was "not known". The same flow changes a name, a type, a height, the canopy width of a tree, or the setback of a plot or an obstacle (Q103). The plot setback of the site changes in the same way, where step 7 is `givePlotSetback(distance)` (Q108).
- **Outcome:** the site has a new revision with the same shapes and IDs.

```mermaid
sequenceDiagram
  autonumber
  actor Engineer
  participant UC as Use case
  participant Imp as SiteImport
  participant Site as Site
  participant Rev as SiteRevision
  Engineer->>UC: edit the site
  UC->>Rev: read the current revision, N
  Rev-->>UC: its plots and obstacles
  UC->>Imp: start a draft from revision N, without a file
  Imp-->>Engineer: the draft, with lines to check flagged
  Engineer->>UC: give the line its voltage
  UC->>Imp: describe(shape, name, facts and setback)
  Imp-->>Engineer: the updated draft, and whether the line lost its own setback
  Engineer->>UC: confirm the draft
  UC->>Imp: confirm()
  alt the site has moved past revision N
    UC-->>Engineer: refused, start again
  else still at revision N
    UC->>Site: revise(plots, obstacles, source)
    Site->>Rev: create the next revision, edited from revision N
    Rev-->>UC: the next revision
    UC-->>Engineer: the site, with the line no longer flagged
  end
```

| Step | Rule checked                                                                                                                                                       | Comes from          |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------- |
| 4    | Each shape keeps its marks, its facts and its ID.                                                                                                                  | Q36, Q24            |
| 5    | A line whose voltage is not known is flagged.                                                                                                                      | Q35                 |
| 7    | Only names, facts and setbacks change in this flow. The next flow adds and removes obstacles.                                                                      | Q36, Q87, Q103      |
| 7    | Another voltage, or a change between AC and DC, removes the line's own setback, and the default of the new values applies. Confirming the assumed 132 kV keeps it. | Q106, A131          |
| 8    | A draft that is ready to be saved also shows its buildable-area preview, worked out again after each change.                                                       | Q120, Q121, A154    |
| 11   | A draft from an older revision cannot be confirmed.                                                                                                                | DDD review, ADR 031 |
| 13   | The source records "edited from revision N".                                                                                                                       | Q36                 |

## Add and remove obstacles without a file

Status: Agreed, 22 Dec 2026, Arun Patra

- **Trigger:** a site visit finds trees that the land file does not show, and a pump house that is no longer there.
- **Outcome:** the site has 1 new revision, with the trees added and the pump house removed. Each other obstacle and each plot keeps its shape and its ID.

```mermaid
sequenceDiagram
  autonumber
  actor Engineer
  participant UC as Use case
  participant Imp as SiteImport
  participant Site as Site
  participant Rev as SiteRevision
  Engineer->>UC: edit the site
  UC->>Rev: read the current revision, N
  Rev-->>UC: its plots and obstacles
  UC->>Imp: start a draft from revision N, without a file
  Imp-->>Engineer: the draft, with the ways to draw each type and the facts it takes
  loop for each tree
    Engineer->>UC: draw a tree on the map
    UC->>Imp: addObstacle(shape, tree)
    alt the shape is not valid, or not allowed for the type
      Imp-->>Engineer: refused, with the reason
    else valid
      Imp-->>Engineer: the draft, with "Tree 1" added by hand, 10 m high, its canopy 5 m wide
    end
  end
  Engineer->>UC: remove the pump house
  UC->>Imp: removeObstacle(obstacle)
  Imp-->>Engineer: the draft, and what changes against revision N
  Engineer->>UC: confirm the draft
  UC->>Imp: confirm()
  alt the site has moved past revision N, or was removed
    UC-->>Engineer: refused
  else still at revision N
    UC->>Site: revise(plots, obstacles, source)
    Site->>Rev: create the next revision, edited from revision N
    Rev-->>UC: the next revision
    UC-->>Engineer: the site at its next revision
  end
```

| Step   | Rule checked                                                                                                                                                               | Comes from           |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| 1      | The project has no other open draft.                                                                                                                                       | Q58, ADR 043         |
| 5      | The domain says what each type can be drawn as, which facts it takes in each form, and where each fact starts. The screen holds no such rule.                              | A86, A95, A94, A96   |
| 7 to 9 | A shape drawn by hand is valid and fits its type, or it is refused.                                                                                                        | A86, A87             |
| 9      | A new obstacle gets a name and the origin "added by hand". A tree starts 10 m high, and as a point with a canopy 5 m wide. The user can change both, as in the flow above. | A81, A89, Q93, Q95   |
| 9, 12  | A draft that is ready to be saved also shows its buildable-area preview, worked out again after each change.                                                               | Q120, Q121, A154     |
| 10     | An obstacle from a file or one added by hand can be removed. No question is asked, and Undo brings it back.                                                                | Q87, A84             |
| 15     | A draft from an older revision, or of a removed site, cannot be confirmed.                                                                                                 | DDD review, Q61; A79 |
| 17     | The new obstacles get their IDs. The others keep theirs. The source records "edited from revision N".                                                                      | Q24, Q36             |

## Solve plots that overlap in a saved site

Status: Agreed, 30 Dec 2026, Arun Patra

- **Trigger:** an engineer edits a site that was saved before plots had to be free of overlaps (A141).
- **Outcome:** the site has a new revision in which no plots overlap. Each earlier revision stays as it is.

```mermaid
sequenceDiagram
    autonumber
    actor Engineer
    participant UC as Use case
    participant Imp as SiteImport
    participant Site as Site
    participant Rev as SiteRevision
    Engineer->>UC: edit the site
    UC->>Rev: read the current revision, N
    Rev-->>UC: its plots and obstacles
    UC->>Imp: start a draft from revision N, without a file
    Imp->>Imp: give each strip to the larger plot,<br/>and find what the engineer has to solve
    Imp-->>Engineer: the draft, what was fixed, and each 2 plots that overlap
    loop until no plots overlap
        Engineer->>UC: open the largest overlap
        UC->>Imp: overlapAnswers(2 plots)
        Imp-->>Engineer: each possible answer, and what the 2 plots become
        alt they are 1 plot
            Engineer->>UC: join them
            UC->>Imp: joinPlots(2 plots)
        else 1 of them keeps the shared land
            Engineer->>UC: say which one
            UC->>Imp: keepSharedLand(plot, other plot)
        end
        Imp-->>Engineer: the updated draft, and what is left to solve
    end
    Engineer->>UC: confirm the draft
    UC->>Imp: confirm()
    alt plots still overlap
        Imp-->>UC: refused, with the reason
        UC-->>Engineer: which plots overlap
    else the site has moved past revision N
        UC-->>Engineer: refused, start again
    else the rules hold
        UC->>Site: revise(plots, obstacles, source)
        Site->>Rev: create the next revision, edited from revision N
        Rev-->>UC: the next revision
        UC-->>Engineer: the site, with plots that do not overlap
    end
```

| Step   | Rule checked                                                                                                                        | Comes from          |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| 4      | A saved site with plots that overlap stays as it is until it is edited or gets a new file.                                          | A141                |
| 5      | The larger plot keeps a strip of at most 1 m wide on average.                                                                       | Q113, A142          |
| 7 to 9 | The answers use the rules of the change itself. One that gives the same land as another is not offered, and none leaves a plot out. | Q122, A155, A142    |
| 11     | The joined plot takes the name, the own setback and the ID of a plot that it was joined from. The other plot shows as removed.      | A139, Q31           |
| 13     | A plot can keep the land only when the other one stays in 1 piece. A plot with no land left is left out.                            | A137, A138          |
| 14     | An answer is 1 change, so Undo and Redo work on it.                                                                                 | Q78                 |
| 17, 18 | A draft cannot be confirmed while plots overlap.                                                                                    | Q112                |
| 19     | A draft from an older revision cannot be confirmed.                                                                                 | DDD review, ADR 031 |
| 21     | A plot that was not joined keeps its ID, also when it lost land.                                                                    | Q24                 |

## Remove a site

Status: Agreed, 22 Dec 2026, Arun Patra

- **Trigger:** the land of a project is given up, and another land is not known yet. Or the wrong file was imported.
- **Outcome:** the project has no current site. The removed site and its revisions stay in our records.

```mermaid
sequenceDiagram
  autonumber
  actor Engineer
  participant UC as Use case
  participant Des as Detailed Design
  participant Imp as SiteImport
  participant Site as Site
  Engineer->>UC: remove the site
  UC-->>Engineer: asks first, and names an import in review that ends with it
  Engineer->>UC: yes, remove it
  UC->>Des: does a design use this site?
  Des-->>UC: yes or no
  alt a design uses it
    UC-->>Engineer: refused, with the reason
  else no design uses it
    opt a draft is open
      UC->>Imp: discard()
    end
    UC->>Site: remove()
    Site-->>UC: removed, its revisions are kept
    UC-->>Engineer: the project, with no site
  end
```

| Step   | Rule checked                                                                                                                            | Comes from         |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| 1      | The user may change the site (`site:manage`), and the project is active.                                                                | A78, A76           |
| 2      | Removing asks first.                                                                                                                    | Q86                |
| 4 to 6 | A site that a design uses is not removed. Detailed Design arrives in phase 7. Until then the answer is no.                              | Q86, A93           |
| 7, 8   | The open draft is discarded and the site is removed in 1 transaction. It is refused when the question in step 2 did not name the draft. | A79, A105, ADR 049 |
| 9      | The revisions do not change.                                                                                                            | Q86, B4            |
