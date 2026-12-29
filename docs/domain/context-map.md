# Context map

The context map shows the bounded contexts of the platform and how each depends on the others. It is the 1 copy: [the architecture document](../architecture/software-architecture.md#bounded-contexts-and-context-map) links here ([ADR 036](../adr/036-domain-models-as-mermaid-in-markdown.md)).

Update this file in the same pull request as any change to a context's boundary: a new context, a context split or merged, or a new or changed relationship. A change to a relationship that the architecture records also needs an ADR.

## The map

Status: Proposed (recorded from the architecture document, with Site as agreed on 17 Dec 2026)

```mermaid
flowchart TB
  subgraph product["Product contexts"]
    eq["Equipment Catalog<br/>Global and tenant items<br/>ACL: PAN and OND files"]
    prj["Project<br/>Name, notes, capacity (AC)"]
    site["Site<br/>Plots, obstacles, revisions<br/>ACL: KML and KMZ files"]
    pb["Pre-bid Estimation<br/>Scenarios to compare"]
    dd["Detailed Design<br/>Numbered revisions, frozen once issued"]
    ter["Terrain<br/>DEM, slope, aspect<br/>ACL: survey, Copernicus"]
    site -- "by id, at most 1 site per project" --> prj
    ter -- "per site" --> site
    pb -- "reference by ID" --> prj
    pb -- "pin revisions" --> eq
    dd -- "reference by ID" --> prj
    dd -- "pin revisions" --> eq
    dd -- "pin revision" --> site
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

| From                  | To                | Relationship                                                                                                                   | Source                                                                     |
| --------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| Site                  | Project           | By `ProjectId`. A project has 0 or 1 site.                                                                                     | [ADR 040](../adr/040-site-has-its-own-identity.md)                         |
| Terrain               | Site              | 1 terrain model per site                                                                                                       | Architecture, "Core domain model"                                          |
| Pre-bid Estimation    | Project           | Reference by ID                                                                                                                | Architecture; [ADR 016](../adr/016-prebid-and-detailed-design-separate.md) |
| Pre-bid Estimation    | Equipment Catalog | Pins spec revisions                                                                                                            | [ADR 017](../adr/017-immutable-equipment-spec-revisions.md)                |
| Detailed Design       | Project           | Reference by ID                                                                                                                | Architecture; ADR 016                                                      |
| Detailed Design       | Equipment Catalog | Pins spec revisions                                                                                                            | ADR 017                                                                    |
| Detailed Design       | Site              | Pins 1 site revision, by `SiteId` and number. Site also gives the setback of each plot and obstacle that a design starts with. | [ADR 039](../adr/039-immutable-site-revisions-pinned-by-designs.md)        |
| Every product context | Platform          | Takes the tenant, the user and the permissions                                                                                 | Architecture; ADRs 008, 012                                                |

Pre-bid Estimation and Detailed Design do not reference each other (ADR 016). Site B15, from the Site interview, questions whether they are 2 contexts or 1 model at 2 levels of detail.

## Open questions

- Whether contour, the elevation of the land, belongs to Site or to Terrain (Site O2). It is decided with Terrain, in phase 6.
- How Pre-bid Estimation gets its land. It is in the backlog (ADR 037), so the map shows no link to Site.

Layout is not a context on this map. The domain expert describes it as 1 of the work products of a design (Site Q3), and its model is discussed with Detailed Design in phase 7 (Site Q4).

## How to draw a relationship

New relationships name their DDD pattern, so that a reader knows who adapts to whom. [Domain-driven design](../learn/domain-driven-design.md#context-map-relationships) explains each.

| Pattern                                  | Use it when                                                               | Label on the arrow                       |
| ---------------------------------------- | ------------------------------------------------------------------------- | ---------------------------------------- |
| Customer and supplier                    | The downstream team's needs shape what the upstream context publishes     | `customer, supplier`                     |
| Conformist                               | The downstream context takes the upstream model as it is                  | `conformist`                             |
| Anti-corruption layer                    | The downstream context translates an outside model into its own           | `ACL`                                    |
| Open host service and published language | The upstream context publishes 1 API or event format for every consumer   | `OHS, PL`                                |
| Shared kernel                            | 2 or more contexts share a small model on purpose (here: `shared-kernel`) | `shared kernel`                          |
| Reference by ID, pins a version          | One aggregate holds another's ID, or the ID of 1 fixed version            | `by id`, `pins version`, `pins revision` |
