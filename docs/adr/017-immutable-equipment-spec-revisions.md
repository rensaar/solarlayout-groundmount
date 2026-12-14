# 017. Immutable equipment spec revisions, pinned by designs, archive only

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers

## Context and problem statement

Scenarios and design revisions use PV modules and inverters from the Equipment Catalog. Staff own global items, and tenants own their own items. Equipment specs get edited over time. We need to decide how a design refers to equipment so that a later edit does not change it.

## Decision drivers

- A later edit to equipment must never change an existing design.
- A design must stay readable when its equipment is retired.
- The original PAN or OND file must be kept for provenance.

## Considered options

1. Immutable spec revisions, pinned by scenarios and design revisions, with archive only.
2. Live references to editable specs.

## Decision outcome

Chosen option: "immutable spec revisions, pinned, archive only". `PvModule` (`modl_`) and `Inverter` (`invrt_`) hold immutable spec revisions. A scenario or design revision pins a spec revision. A live reference to an editable spec would let a catalog edit change finished designs.

- Global items are owned by staff. Tenant items are owned by a tenant, optionally copied from a global item.
- Items are archived, never deleted.
- The original PAN or OND file is kept in Amazon S3.

### Consequences

Good:

- An existing design keeps the exact equipment values it was made with.
- An archived item stays readable for each design that pins it.

Bad:

- Each edit creates a new revision, so the catalog grows over time.
- A design that should use a newer revision must be changed to pin it.

### Confirmation

The phase 4 exit check: an archived item stays readable where pinned. The phase 7 exit check: editing equipment changes no existing scenario or revision.

## More information

- [Core domain model](../architecture/software-architecture.md#core-domain-model)
- [Phases](../architecture/software-architecture.md#phases)
- Related: [016](016-prebid-and-detailed-design-separate.md)
