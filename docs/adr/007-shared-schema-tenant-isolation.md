# 007. Shared schema with a tenant ID, Hibernate @TenantId and build rules

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers

## Context and problem statement

The platform is multi-tenant. 1 tenant must never read or write another tenant's data. We need to decide how tenant data is separated in Postgres and what enforces the separation.

## Decision drivers

- Isolation must be enforced by the code and the build, not by each developer remembering a filter.
- The tenant must come from the token, never from a request parameter.
- Staff need a controlled way to read across tenants.
- The design should leave room for stronger database controls later.

## Considered options

1. A shared schema, with a `tenant_id` column on each tenant table, Hibernate `@TenantId` and build rules.
2. Postgres row-level security now.
3. A schema or a database per tenant.

## Decision outcome

Chosen option: "shared schema with `tenant_id`, `@TenantId` and build rules". Postgres holds all product data in 1 shared schema. Isolation is enforced in the persistence layer and by the build.

- Hibernate `@TenantId` on each tenant-owned JPA entity adds the tenant filter to queries and sets the tenant on inserts.
- A build rule fails when a persistence entity has no tenant ID and is not marked global.
- Native SQL is banned outside 1 allowlisted read adapter, because it bypasses the Hibernate filter.
- Staff cross-tenant reads go through a separate, explicitly named read path.

Row-level security is not used now. It can be added later without code changes.

### Consequences

Good:

- 1 schema and 1 migration history serve all tenants.
- Global tables are explicit. In the first release they are the staff-owned equipment catalog, plans and entitlements.

Bad:

- Isolation depends on Hibernate and the build rules, not on the database itself.
- Queries that need native SQL must live in the allowlisted read adapter.

### Confirmation

Konsist rules check tenant IDs on entities and the native SQL ban. An integration test proves, for each repository, that tenant A cannot read or write tenant B's data.

## More information

- [Tenant isolation](../architecture/software-architecture.md#tenant-isolation)
- [Authorization](../architecture/software-architecture.md#authorization)
- [Guardrails and CI](../architecture/software-architecture.md#guardrails-and-ci)
- Related: [004](004-postgres-with-postgis-on-rds.md), [006](006-spring-data-jpa-in-adapters-only.md)
