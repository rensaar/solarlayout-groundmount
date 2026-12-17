# Site: lifecycle

How a site import and a site move from state to state, what moves them, and what is allowed in each state. This is a first draft for batch 2 to test.

**Draft and version.** A draft is not a version. The draft lives in a site import; the site itself never holds one. Only a confirmed draft makes a site version, so a design can pin only confirmed land. The architecture sets the first part, with `SiteImport` as its own aggregate; the rest is Proposed.

## Site import

Status: Proposed

```mermaid
stateDiagram-v2
  direction LR
  [*] --> Draft : import a file or draw
  Draft --> Draft : correct
  Draft --> Confirmed : confirm
  Draft --> Discarded : discard
  Confirmed --> [*]
  Discarded --> [*]
  note right of Confirmed
    Makes 1 site version.
  end note
```

| State     | What is allowed                   | What is refused                                                              |
| --------- | --------------------------------- | ---------------------------------------------------------------------------- |
| Draft     | Correct a shape, confirm, discard | Confirm, while a shape has a defect or the site has moved to a newer version |
| Confirmed | Read                              | Any change. It is the record of where the version came from.                 |
| Discarded | Read                              | Any change                                                                   |

A file that cannot be read, or that holds no usable shape, is refused when it arrives and makes no draft. Which defects cause that is open (O10).

## Site

Status: Proposed

```mermaid
stateDiagram-v2
  direction LR
  [*] --> Active : confirm the first draft, version 1
  Active --> Active : confirm a later draft, next version
  Active --> Archived : archive with its project
  Archived --> [*]
  note right of Archived
    Read only. Its versions stay readable
    for the designs that pin them.
  end note
```

| State    | What is allowed                                       | What is refused                 |
| -------- | ----------------------------------------------------- | ------------------------------- |
| Active   | Confirm a draft into a new version, read each version | A change to an existing version |
| Archived | Read each version                                     | A new version                   |

## Points to test in batch 2

- A site does not exist before its first draft is confirmed. A project can therefore have no site yet, where the architecture says exactly 1 (O4).
- A change to an existing site, such as moving 1 corner on the map, also goes through a draft (A8).
- Archiving follows the project (A12). Whether an archived site can be restored is not asked yet (O18).
