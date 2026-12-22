# 046. A project is archived first, then deleted, and its record is kept

- Status: Accepted
- Date: 22 Dec 2026
- Deciders: Arun Patra
- Supersedes: none
- Amends: [ADR 030](030-project-in-the-first-release.md) (its operations and permissions), [ADR 040](040-site-has-its-own-identity.md) (the sentence "when archiving is added, a project's site is archived with it"), and the Project row and the backlog in [the architecture document](../architecture/software-architecture.md#core-domain-model)

## Context and problem statement

A project that is finished, or was made by mistake, stays in the list for good. ADR 030 left removal to phase 5, and ADR 040 said only that a site is archived with its project. This ADR answers how a project leaves the list, who may do it, what can be undone, and what happens to its site and its designs.

## Decision drivers

- A project holds work that is expensive to repeat, so a mistake must be easy to undo.
- An organisation's own people should not see a project that nobody needs.
- Site today, and Detailed Design later, must follow 1 rule without a state of their own to keep in step.

## Considered options

1. Archive, then delete. The project alone has the state, and a deleted project's record is kept.
2. Delete at once, with no archive.
3. Archive the site and each design with the project, each with a state of its own.
4. Erase the data when a project is deleted.

## Decision outcome

Chosen option: "archive, then delete", decided by Arun Patra on 22 Dec 2026. Option 2 lost because 1 wrong click would remove the work. Option 3 lost because restoring would have to undo many changes in several contexts, and could leave some behind. Option 4 lost because the record must stay; how long it is kept is a later decision.

- **States:** a project is active, archived or deleted. Archive moves it from active to archived, restore moves it back, and delete moves it from archived to deleted. An active project cannot be deleted in 1 step.
- **Archived:** the project, its site and each site revision can be read, and nothing can change. An import in review is kept, and continues after a restore.
- **Deleted:** the project answers "not found" to its organisation's people, like one that never existed. They cannot restore it. The record is kept.
- **Permissions:** `project:archive` and `project:restore` for admins and members, `project:delete` for admins only.
- **Other contexts:** a site, an import and a design record no state for archiving. Each context asks Project, through its published API, whether the project can be read and whether it can change.
- **History:** who did it, and when, goes to the audit record with an event of its own: `project.archived`, `project.restored` or `project.deleted`.

### Consequences

Good:

- Archiving can be undone in 1 step, and the project returns as it was.
- Archiving changes 1 record, however large the site is.

Bad:

- Each change in Site, and later in Detailed Design, must ask Project first. A context that forgets would let someone change an archived project.
- Deleted projects stay in the database until a purge is decided. The product does not tell people that their data is erased.

### Confirmation

- Domain tests prove each move between states, and each one that is refused.
- Application tests prove the 3 permissions, and that Site refuses a change while its project is archived.
- Web adapter tests prove that a deleted project is not found.

## More information

- [Project's lifecycle](../domain/project/lifecycle.md) and [what other contexts see](../domain/project/model.md#what-other-contexts-see)
- [The Project interview](../domain/project/interview.md): B1 to B5, A2 to A13
- [Site's lifecycle](../domain/site/lifecycle.md#site), and A76 in [the Site interview](../domain/site/interview.md)
- Open: how long a deleted project is kept, and who may purge it (Project O3)
- Related: [012](012-permission-based-authorisation.md), [031](031-concurrency-idempotency-pagination-and-validation.md), [034](034-admin-and-member-roles-only.md), [043](043-one-change-in-progress-per-project.md)
