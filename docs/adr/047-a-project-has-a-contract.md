# 047. A project has at most 1 contract, with a kind and the AC capacity

- Status: Accepted
- Date: 22 Dec 2026
- Deciders: Arun Patra
- Supersedes: none
- Amends: [ADR 030](030-project-in-the-first-release.md) (`contractedCapacityAc` is a field of the project), and the Project row in [the architecture document](../architecture/software-architecture.md#core-domain-model)

## Context and problem statement

A solar plant is designed for a capacity that someone agreed: in a tender, in a power purchase agreement, or for the owner's own use. ADR 030 holds that capacity as 1 field among the project's details, and nothing says how the project came about. This ADR answers where the contracted capacity and the kind of contract belong. "Contract" here is never the API contract in `contracts/`.

## Decision drivers

- Contract is a concept of its own to the domain expert, and more will be known about it later.
- A project often starts before its contract is known.
- Nothing is calculated from the kind today, so the model should stay small.

## Considered options

1. A contract as a part of the project, with an optional kind and an optional AC capacity.
2. The capacity stays on the project's details, with the kind as 1 more field.
3. A contract as an aggregate, or a context, of its own.

## Decision outcome

Chosen option: "a part of the project". Arun Patra decided on 22 Dec 2026 that Contract is a concept of its own, 1 for each project, with a kind and the AC capacity. Option 2 lost because it hides that concept among the name and the notes. Option 3 lost because a contract has no life of its own yet: no files, amendments or approvals.

- **Shape:** `Contract` is a value object in the Project aggregate. A project has 0 or 1. It holds a kind, a capacity, or both; with neither, there is no contract.
- **Kind:** tender, PPA (power purchase agreement) or captive. It says how the project came about, not which papers exist. It is information only.
- **Capacity:** `contractedCapacityAc` moves from the project's details to the contract. Its meaning and its rule stay: the AC power in the grid connection agreement, greater than 0 W.
- **Later:** the tariff, the tender's details and uploaded files are not modelled, and nothing holds a place for them.

### Consequences

Good:

- What is agreed about a plant has 1 place, and it can grow without changing the project's details.
- A project can still be created with a name only.

Bad:

- The API and the database change, because the capacity is on the project today. The contract file changes first, as for each API change.
- If a contract gets files, amendments or approvals, it becomes an aggregate or a context of its own, by a new ADR.

### Confirmation

- Domain tests prove that a contract with neither value is no contract, and that a capacity is greater than 0 W.
- Web adapter tests prove the request and the response against the API contract.

## More information

- [The Project model](../domain/project/model.md) and [its glossary](../domain/project/glossary.md)
- [The Project interview](../domain/project/interview.md): B8 to B12, A14 to A19
- Open: what the tariff, the tender's details and uploaded files need (Project O4)
- Related: [016](016-prebid-and-detailed-design-separate.md), [030](030-project-in-the-first-release.md)
