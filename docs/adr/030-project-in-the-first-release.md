# 030. Project in the first release: fields, operations and permissions

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers
- Supersedes: none
- Amends: none; it settles what the architecture document's core domain table leaves open for Project

## Context and problem statement

The architecture names Project's contents (name, description, notes, contracted capacity in W AC at the point of interconnection) and its ID prefix (`prj_`), but not which fields are required, their limits, which operations exist, or which roles may use them. Phase 3 builds Project as the golden path, so these choices also set the example for every later context.

## Decision drivers

- A project is often created before its capacity is known, at the start of a bid.
- Later contexts (Site, Pre-bid Estimation, Detailed Design) will reference a project by ID, so removing one needs rules that do not exist yet.
- Permissions are checked by name, never by role (ADR 012), and the first release runs with 1 admin per tenant.

## Considered options

1. The fields, operations and permissions below.
2. Capacity required at creation.
3. Delete, or archive, in this phase.

## Decision outcome

Chosen option 1. Requiring capacity would force a made-up number into early bids. A delete or archive rule decided now would be decided without the contexts that depend on it; phase 5, which adds the first one, decides it.

**Fields:**

| Field                  | Required | Rule                                                                |
| ---------------------- | -------- | ------------------------------------------------------------------- |
| `name`                 | yes      | 1 to 120 characters, not blank; leading and trailing spaces removed |
| `description`          | no       | at most 1,000 characters                                            |
| `notes`                | no       | at most 10,000 characters                                           |
| `contractedCapacityAc` | no       | a power greater than 0 W, as `{"value": 2400000, "unit": "W"}`      |

An empty optional text is stored as absent. Names need not be unique: 2 bids for the same site may share one.

**Operations:** create, read 1, list (newest first, by cursor), and replace the editable fields (`PUT` with `If-Match`). ADR 031 sets how these behave.

**Permissions** (the mapping stays in `RolePermissions`, ADR 026):

| Permission       | admin | member | viewer |
| ---------------- | ----- | ------ | ------ |
| `project:read`   | yes   | yes    | yes    |
| `project:create` | yes   | yes    | no     |
| `project:update` | yes   | yes    | no     |

Each create and update writes an audit entry and an outbox event, `project.created` or `project.updated`, in the same transaction.

### Consequences

Good:

- Project shows each pattern later contexts need, without rules invented ahead of their need.
- A viewer can be given read access when the viewer role is used.

Bad:

- A project created by mistake stays until phase 5 adds removal. Renaming it is the workaround.

### Confirmation

Domain tests prove the field rules; application tests prove each use case's permission; the web adapter tests prove the contract.

## More information

- [Core domain model](../architecture/software-architecture.md#core-domain-model)
- [ADR 012](012-permission-based-authorisation.md), [ADR 026](026-permission-checks-in-use-cases.md), [ADR 031](031-concurrency-idempotency-pagination-and-validation.md)
