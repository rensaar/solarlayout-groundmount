# Site: sequences

The key flows of Site: who asks for what, which aggregate decides, and what other contexts learn.

## Import a KMZ and create the site

Status: Proposed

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
    File-->>UC: the shapes as uploaded
    UC->>Imp: start a draft from the shapes
    Imp->>Imp: close gaps up to 100 m, mark the other defects
    Imp-->>UC: draft with repairs and open defects
    UC-->>Web: draft
    Web-->>Engineer: the raw file on the map, defects on top
    loop until no defect is open
      Engineer->>Web: resolve a shape
      Web->>UC: resolve(shape, choice)
      UC->>Imp: resolve(shape, choice)
      Imp-->>Engineer: the updated draft
    end
    Engineer->>Web: confirm
    Web->>UC: confirm the draft
    UC->>Imp: confirm()
    alt a defect is open, or there is no plot
      Imp-->>UC: refused, with each reason
      UC-->>Engineer: what is left to resolve
    else the project already has a site
      UC-->>Engineer: refused, the project has a site
    else the rules hold
      UC->>Site: create from the confirmed shapes
      Site-->>UC: site at revision 1
      UC-->>Web: site
      Web-->>Engineer: plots, areas, obstacles and the preview
    end
  end
```

| Step | Rule checked                                                                       | Comes from                  |
| ---- | ---------------------------------------------------------------------------------- | --------------------------- |
| 3    | The project belongs to the engineer's tenant.                                      | Root rule, tenant isolation |
| 6    | Only an unreadable file, or one with no usable shape, is rejected.                 | Q10                         |
| 11   | Gaps up to 100 m are closed automatically; ambiguous defects are left to the user. | Q10                         |
| 14   | The engineer sees what was uploaded before anything is confirmed.                  | Q10                         |
| 21   | No open defect, and at least 1 plot.                                               | B12, Q7                     |
| 24   | At most 1 site per project.                                                        | Q6                          |

## Import again while a design uses the site

Status: Proposed

- **Trigger:** an engineer uploads a corrected file for a project that has a site.
- **Outcome:** the site has a new revision. A design that pins the earlier revision does not change.

```mermaid
sequenceDiagram
  autonumber
  actor Engineer
  participant UC as Use case
  participant Imp as SiteImport
  participant Site as Site
  participant Des as Detailed Design
  Note over Des: pins revision 1
  Engineer->>UC: import a corrected file
  UC->>Imp: start a draft from revision 1
  Engineer->>UC: review and confirm
  UC->>Imp: confirm()
  alt the site has moved past revision 1
    UC-->>Engineer: refused, start again from the current revision
  else still at revision 1
    UC->>Site: revise(plots, obstacles, source)
    Site->>Site: keep the ID of each unchanged plot and obstacle
    Site-->>UC: revision 2
    UC-->>Engineer: site at revision 2
  end
  Des->>UC: read revision 1
  UC-->>Des: revision 1, unchanged
  Note over Des: moves to revision 2 only when the user asks
```

| Step | Rule checked                                                    | Comes from        |
| ---- | --------------------------------------------------------------- | ----------------- |
| 5    | A draft from an older revision cannot be confirmed.             | Proposed, ADR 031 |
| 7    | An unchanged plot or obstacle keeps its ID.                     | Q13 (A9)          |
| 11   | A revision never changes, and the design keeps the one it pins. | B4, B5            |

Detailed Design arrives in phase 7. Until then nothing pins a revision, and this flow shows what Site must already guarantee.
