# 038. Site import takes KML and KMZ first

- Status: Accepted
- Date: 17 Dec 2026
- Deciders: Arun Patra
- Supersedes: none
- Amends: the `SiteImport` row and the phase 5 row in [the architecture document](../architecture/software-architecture.md#phases)

## Context and problem statement

The architecture's phase 5 brings land into a project in 4 ways: KML, KMZ, DXF and drawing on the map. The Site interview asked which of them the first release needs. This ADR answers what phase 5 delivers, and where the other ways go.

## Decision drivers

- A first slice that an engineer can check on real sites.
- The user sees the file as uploaded before confirming anything.
- The Site model must not depend on how the land data arrived.

## Considered options

1. Phase 5 takes KML and KMZ. DXF, drawing by hand and DWG are in the backlog, with no phase.
2. Phase 5 takes KML, KMZ and DXF, and drawing on the map, as first planned.

## Decision outcome

Chosen option: "phase 5 takes KML and KMZ", because both carry their own location and are enough to prove the model on real sites. Option 2 adds a step for the user to give a DXF file its location, and a drawing tool, before anyone has checked the model.

- Phase 5 delivers KML and KMZ import, the raw file shown on the map, draft review and confirm.
- The backlog holds DXF, with a location that the user gives, drawing by hand, and DWG.
- Each way ends in the same draft and the same Site model.

### Consequences

Good:

- Phase 5 is smaller, and its review step is the same for each later format.

Bad:

- A user who has only a DXF or DWG file must convert it to KML or KMZ first.
- Until drawing arrives, a change to a site means importing a file again.

## More information

- [Phases](../architecture/software-architecture.md#phases)
- The Site interview, where the decision is recorded: [pull request 22](https://github.com/rensaar/solarlayout-groundmount/pull/22)
- Related: [020](020-local-first-build-in-10-phases.md), [037](037-detailed-design-before-pre-bid-estimation.md)
