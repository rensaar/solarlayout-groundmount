# 016. Pre-bid Estimation and Detailed Design as separate contexts, with no bid process

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers

## Context and problem statement

Users estimate a project before a bid and design it in detail later. Both kinds of work reference a project and its equipment, but they follow different rules. We need to decide whether they are 1 model or 2, and whether the platform encodes a bid process.

## Decision drivers

- The platform offers capabilities, not processes.
- Pre-bid work needs parallel, editable alternatives, compared side by side.
- Detailed design needs numbered revisions that freeze once issued.
- Any user can work in either capability.

## Considered options

1. 2 separate contexts, Pre-bid Estimation and Detailed Design, with no bid process.
2. 1 design entity with a kind flag.

## Decision outcome

Chosen option: "separate contexts, no bid process". Both contexts reference `ProjectId`, and neither knows the other. 1 entity with a kind flag would mix 2 sets of rules in 1 aggregate.

| Context            | Aggregate                  | Rules                                                                   |
| ------------------ | -------------------------- | ----------------------------------------------------------------------- |
| Pre-bid Estimation | `Scenario` (`scen_`)       | Parallel alternatives, editable, compared side by side.                 |
| Detailed Design    | `DesignRevision` (`drev_`) | Numbered revisions (Rev A, Rev 0, Rev 1); an issued revision is frozen. |

There is no persona, no "winning bid" and no promotion from scenario to revision.

### Consequences

Good:

- Each aggregate keeps its own rules: scenarios stay editable, and issued revisions stay frozen.
- Both contexts can be built in parallel, and future domains join the same way.

Bad:

- A user who wants to reuse a scenario looks it up and re-enters it in a design revision.

### Confirmation

The phase 7 exit check: an issued revision rejects edits.

## More information

- [Core domain model](../architecture/software-architecture.md#core-domain-model)
- [Bounded contexts and context map](../architecture/software-architecture.md#bounded-contexts-and-context-map)
- Related: [017](017-immutable-equipment-spec-revisions.md)
