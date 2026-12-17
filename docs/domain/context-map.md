# Context map

The context map shows the bounded contexts of the platform and how each depends on the others. It is the 1 copy: [the architecture document](../architecture/software-architecture.md#bounded-contexts-and-context-map) links here ([ADR 036](../adr/036-domain-models-as-mermaid-in-markdown.md)).

Update this file in the same pull request as any change to a context's boundary: a new context, a context split or merged, or a new or changed relationship. A change to a relationship that the architecture records also needs an ADR.

## The map

Status: Proposed (recorded from the architecture document as first written)

```mermaid
flowchart TB
  subgraph product["Product contexts"]
    eq["Equipment Catalog<br/>Global and tenant items<br/>ACL: PAN and OND files"]
    prj["Project<br/>Name, notes, capacity (AC)"]
    site["Site<br/>Parcels, obstructions<br/>ACL: KML, KMZ, DXF, map"]
    pb["Pre-bid Estimation<br/>Scenarios to compare"]
    dd["Detailed Design<br/>Numbered revisions, frozen once issued"]
    ter["Terrain<br/>DEM, slope, aspect<br/>ACL: survey, Copernicus"]
    site -- "1 site per project" --> prj
    ter -- "per site" --> site
    pb -- "reference by ID" --> prj
    pb -- "pin revisions" --> eq
    dd -- "reference by ID" --> prj
    dd -- "pin revisions" --> eq
  end
  subgraph platform["Platform"]
    id["Identity<br/>Clerk adapter, tokens, sync"]
    ten["Tenancy<br/>Tenants, members, roles, invites"]
    adm["Administration<br/>Staff only, view as tenant"]
    aud["Audit<br/>Append-only log from outbox"]
    ent["Entitlements<br/>Plan limits, stub adapter now"]
  end
  platform -- "tenant, user, permissions" --> product
```

An arrow points from the context that depends to the context it depends on. "Product contexts" groups the contexts that serve plant design; whether each is core, supporting or generic is decided with the domain expert and written in its own `README.md`. Product contexts reference each other by ID only. An anti-corruption layer (ACL) translates every outside format at the edge of the context that receives it.

## Relationships

| From                  | To                | Relationship                                   | Source                                                                     |
| --------------------- | ----------------- | ---------------------------------------------- | -------------------------------------------------------------------------- |
| Site                  | Project           | 1 site per project, by `ProjectId`             | Architecture, "Core domain model". Questioned by issue 17 (see below).     |
| Terrain               | Site              | 1 terrain model per site                       | Architecture, "Core domain model"                                          |
| Pre-bid Estimation    | Project           | Reference by ID                                | Architecture; [ADR 016](../adr/016-prebid-and-detailed-design-separate.md) |
| Pre-bid Estimation    | Equipment Catalog | Pins spec revisions                            | [ADR 017](../adr/017-immutable-equipment-spec-revisions.md)                |
| Detailed Design       | Project           | Reference by ID                                | Architecture; ADR 016                                                      |
| Detailed Design       | Equipment Catalog | Pins spec revisions                            | ADR 017                                                                    |
| Every product context | Platform          | Takes the tenant, the user and the permissions | Architecture; ADRs 008, 012                                                |

Pre-bid Estimation and Detailed Design do not reference each other (ADR 016). Site B15, from the Site interview, questions whether they are 2 contexts or 1 model at 2 levels of detail.

## Open questions

These come from [issue 17](https://github.com/rensaar/solarlayout-groundmount/issues/17). This map changes when they are answered and agreed, not before.

- No design context is linked to Site, so the map does not say how a design gets its land.
- Layout is named as a later context but has no phase, and it is likely the first real consumer of Site.
- The architecture says 1 project has exactly 1 site; ADR 030 says 2 bids may be for the same site.

## How to draw a relationship

New relationships name their DDD pattern, so that a reader knows who adapts to whom. [Domain-driven design](../learn/domain-driven-design.md#context-map-relationships) explains each.

| Pattern                                  | Use it when                                                               | Label on the arrow      |
| ---------------------------------------- | ------------------------------------------------------------------------- | ----------------------- |
| Customer and supplier                    | The downstream team's needs shape what the upstream context publishes     | `customer, supplier`    |
| Conformist                               | The downstream context takes the upstream model as it is                  | `conformist`            |
| Anti-corruption layer                    | The downstream context translates an outside model into its own           | `ACL`                   |
| Open host service and published language | The upstream context publishes 1 API or event format for every consumer   | `OHS, PL`               |
| Shared kernel                            | 2 or more contexts share a small model on purpose (here: `shared-kernel`) | `shared kernel`         |
| Reference by ID, pins a version          | One aggregate holds another's ID, or the ID of 1 fixed version            | `by id`, `pins version` |
