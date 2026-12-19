# Site: sequences

The key flows of Site: who asks for what, which aggregate decides, and what other contexts learn.

## Import a KMZ and create the site

Status: Agreed, 20 Dec 2026, Arun Patra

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
      Engineer->>Web: accept suggested outlines, mark shapes,<br/>leave out the rest inside a plot, select points to join,<br/>resolve a defect, undo a repair, or undo and redo a change
      Web->>UC: acceptOutlines, mark, leaveOutRest, joinPoints, resolve, undo or redo
      UC->>Imp: acceptOutlines, mark, leaveOutRest, joinPoints, resolve, undo or redo
      opt a line is marked as a plot
        Imp->>Imp: close a gap up to 100 m, then check the boundary for loops
      end
      opt an area that may be a boundary is fixed
          Imp->>Imp: suggest the outer boundaries again
      end
      Imp-->>Engineer: the updated draft, with repairs, open defects,<br/>what is inside each plot, and what is left to do
    end
    Web-->>Engineer: how many shapes are left out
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

| Step | Rule checked                                                                                                                                                                                                            | Comes from                  |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| 3    | The project belongs to the engineer's tenant.                                                                                                                                                                           | Root rule, tenant isolation |
| 6    | Only an unreadable file, or one with no usable shape, is rejected.                                                                                                                                                      | Q10                         |
| 11   | In areas, loops up to 1 m² are removed, and holes that cross the outer edge are cut there, automatically. The rest is left to the user.                                                                                 | Q33, Q40, Q44               |
| 12   | Points are joined in file order. The draft plot has a warning, and the engineer accepts it, selects other points or leaves them out.                                                                                    | Q29, A18                    |
| 13   | Land drawn within 1 m is suggested as 1 outer boundary, and so is each clean area that stands alone, and each closed line that holds other areas or lines, largest first. None is marked until the engineer accepts it. | Q68, Q69, Q72, Q76, A44     |
| 16   | The engineer sees what was uploaded, and each repair, before anything is confirmed.                                                                                                                                     | Q10, Q17, Q18               |
| 20   | A line is checked for a gap only when it is marked as a plot. A gap up to 100 m is closed, and the closed boundary is checked for loops.                                                                                | Q18, Q40                    |
| 21   | A fix to an area that may be a boundary finds the outlines again. Plots that the engineer accepted stay plots.                                                                                                          | A48, A55                    |
| 22   | Nothing inside a plot is left out unseen: 1 notice for each plot counts what is inside it and has no mark.                                                                                                              | Q70, Q71, A43, A47          |
| 23   | A shape that is not marked is left out, and the engineer sees how many there are.                                                                                                                                       | Q26                         |
| 26   | Each obstacle has its type and height, no used shape has an open defect, and there is at least 1 plot. A line's voltage may be "not known".                                                                             | B12, Q7, Q19, Q35           |
| 29   | At most 1 site per project.                                                                                                                                                                                             | Q6                          |

## Import again while a design uses the site

Status: Agreed, 20 Dec 2026, Arun Patra

- **Trigger:** an engineer uploads a corrected file for a project that has a site.
- **Outcome:** the site has a new revision, in which a corrected plot keeps its ID. A design that pins the earlier revision does not change.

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
  UC->>Imp: start a draft from revision 1
  Imp->>Imp: match and mark identical shapes, propose 1 shape for each other plot and obstacle
  Imp-->>Engineer: what is added, removed, corrected and unchanged,<br/>and the pieces of each plot that is split
  loop until each proposed match has an answer
    alt the same land, corrected
      Engineer->>UC: confirm "Plot 2, corrected"
      UC->>Imp: confirmMatch(shape)
    else a split plot
        Engineer->>UC: choose the piece that stays "Plot 2"
        UC->>Imp: confirmMatch(shape)
    else other land
      Engineer->>UC: mark the shape as a new plot
      UC->>Imp: markAsNew(shape)
    end
  end
  Imp-->>Engineer: how many shapes are left out, and which plots are removed
  Engineer->>UC: confirm the draft
  UC->>Imp: confirm()
  alt the site has moved past revision 1
    UC-->>Engineer: refused, start again
  else still at revision 1
    UC->>Site: revise(plots, obstacles, source)
    Site->>Rev: create revision 2, matched shapes keep their IDs
    Rev-->>UC: revision 2
    UC-->>Engineer: site at revision 2
  end
  Des->>UC: read revision 1
  UC-->>Des: revision 1, unchanged
  Note over Des: moves only when the user asks
```

| Step    | Rule checked                                                                                                                                                                                                                                                    | Comes from                   |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| 5       | An identical shape matches automatically, and starts marked with its name and facts. Any other match is only proposed, an area only when it, or the pieces of a split plot together, cover at least half of the current one, and an ID goes to at most 1 shape. | Q24, Q31, Q38, Q39, Q65, Q67 |
| 6       | The engineer sees what changed against the current revision.                                                                                                                                                                                                    | DDD review, Q24              |
| 7 to 12 | The engineer decides whether a shape is the same land or a new plot, and which piece of a split plot keeps the ID. A confirmed shape is marked, with its name and facts.                                                                                        | Q24, Q31, Q38                |
| 13      | No plot disappears without the engineer seeing it.                                                                                                                                                                                                              | DDD review, Q26              |
| 16      | A draft from an older revision cannot be confirmed.                                                                                                                                                                                                             | DDD review, ADR 031          |
| 17      | The next revision is the current number plus 1.                                                                                                                                                                                                                 | DDD review, B4               |
| 18      | A plot or an obstacle keeps its ID when it is identical or its match is confirmed.                                                                                                                                                                              | Q24, DDD review              |
| 22      | A revision never changes, and the design keeps the one it pins.                                                                                                                                                                                                 | B4, B5, Q25                  |

Detailed Design arrives in phase 7. Until then nothing pins a revision, and this flow shows what Site must already guarantee.

## Change a voltage without a file

Status: Agreed, 17 Dec 2026, Arun Patra

- **Trigger:** the utility confirms the voltage of a line that was "not known". The same flow changes a name, a type or a height.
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
  UC->>Imp: describe(shape, name and facts)
  Imp-->>Engineer: the updated draft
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

| Step | Rule checked                                         | Comes from          |
| ---- | ---------------------------------------------------- | ------------------- |
| 4    | Each shape keeps its marks, its facts and its ID.    | Q36, Q24            |
| 5    | A line whose voltage is not known is flagged.        | Q35                 |
| 7    | Only names and obstacle facts change, never a shape. | Q36                 |
| 11   | A draft from an older revision cannot be confirmed.  | DDD review, ADR 031 |
| 13   | The source records "edited from revision N".         | Q36                 |
