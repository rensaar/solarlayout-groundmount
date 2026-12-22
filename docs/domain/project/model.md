# Project: model

What a project holds and the rules it keeps. The words come from [glossary.md](glossary.md); the reasons come from [interview.md](interview.md). How the state changes is in [lifecycle.md](lifecycle.md).

## Project

Status: Agreed, 22 Dec 2026, Arun Patra

```mermaid
classDiagram
  direction TB
  namespace ProjectContext {
    class Project {
      <<aggregate root>>
      ProjectId id
      Long version
      Instant createdAt
      Instant updatedAt
      revise(details, contract) Project
      archive(at) Project
      restore() Project
      delete(at) Project
    }
    class ProjectDetails {
      <<value object>>
      name
      description
      notes
    }
    class Contract {
      <<value object>>
      ContractKind kind [0..1]
      capacityAc in W [0..1]
    }
    class ContractKind {
      <<value object>>
      Tender
      PPA
      Captive
    }
    class ProjectState {
      <<value object>>
      Active
      Archived, since when
      Deleted, since when
    }
    class ProjectChanged {
      <<domain event>>
      created, updated, archived,
      restored or deleted
      ProjectId id
      who and when
    }
    class ProjectRepository {
      <<repository>>
      find(id) Project
      page(state) Project list
      add(project)
      replace(project) Project
    }
  }
  Project --> "1" ProjectDetails : has
  Project --> "0..1" Contract : has
  Contract --> "0..1" ContractKind : is of
  Project --> "1" ProjectState : is in
  Project ..> ProjectChanged : publishes
  ProjectRepository ..> Project : stores
```

`ProjectChanged` stands for 5 events, 1 for each thing that can happen: `project.created` and `project.updated`, which exist, and `project.archived`, `project.restored` and `project.deleted`, which are new.

| Rule (invariant)                                                                                                         | Comes from   |
| ------------------------------------------------------------------------------------------------------------------------ | ------------ |
| A project has a name of 1 to 120 characters. Its description and notes are optional.                                     | B6, ADR 030  |
| A project has at most 1 contract. The kind and the capacity are each optional, and a contract holds at least 1 of them.  | B8, A14, A15 |
| A contract has at most 1 kind: tender, PPA or captive.                                                                   | B8, A17      |
| A contracted capacity is greater than 0 W.                                                                               | ADR 030      |
| A project is in exactly 1 state: active, archived or deleted. A new project is active.                                   | B1, A2       |
| Only an active project can change its details or its contract, or be archived.                                           | A5           |
| Only an archived project can be restored or deleted.                                                                     | B1, B3       |
| A deleted project never changes again.                                                                                   | A2           |
| Archiving, restoring and deleting change the state only. The details, the contract and the date of the last change stay. | A10, A11     |

- **Identity:** `ProjectId`, with the prefix `prj_`. It never changes, through archiving and restoring included.
- **Consistency boundary:** the project alone. Archiving changes no site, import or design (A4).
- **References:** its organisation. It holds no reference to its site; the site holds the project's ID ([ADR 040](../../adr/040-site-has-its-own-identity.md)).
- **Events:** each goes to the audit record with who did it and when, in the same transaction as the change (A3, B5).

## Who can do what

The permissions of each role. A check names the permission and never the role (ADR 012). The last 3 are new.

| Action                             | Permission        | Admin | Member | Comes from |
| ---------------------------------- | ----------------- | ----- | ------ | ---------- |
| Read                               | `project:read`    | yes   | yes    | ADR 030    |
| Create                             | `project:create`  | yes   | yes    | ADR 030    |
| Change the details or the contract | `project:update`  | yes   | yes    | ADR 030    |
| Archive                            | `project:archive` | yes   | yes    | B4, A7     |
| Restore                            | `project:restore` | yes   | yes    | B4, A7     |
| Delete                             | `project:delete`  | yes   | no     | B4, A7     |

Reading an archived project needs `project:read` only: whoever can open a project can view it once it is archived (B2).

## What other contexts see

Site today, and Detailed Design later, ask Project before they act. Project answers through its published API, and no context reads another's tables. Each context applies the answer to its own work.

| Project's answer | Reading a site or a design | Changing, importing, confirming or discarding |
| ---------------- | -------------------------- | --------------------------------------------- |
| Active           | Allowed                    | Allowed                                       |
| Archived         | Allowed                    | Refused: the project is archived              |
| Not found        | Not found                  | Not found                                     |

- Project gives the answer "not found" for a project that is deleted and for one that never existed, so another context cannot tell them apart (A6).
- Site asks today whether the project exists. It would ask also whether the project can change, before each change to a site or an import.
- A change to a site that is saved at the same moment as the project is archived can go either way. Neither result breaks a rule: the change is kept, or it is refused.
