# 006. Spring Data JPA in adapters only, with entities separate from the domain

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers

## Context and problem statement

Aggregates must be persisted to Postgres, with tenant filtering, PostGIS geometry and optimistic locking. The domain layer must not depend on JPA. We need to decide which persistence library to use and where its classes live.

## Decision drivers

- Domain modules may depend only on the shared kernel, the Kotlin standard library and JTS.
- Tenant isolation relies on Hibernate `@TenantId` on tenant-owned entities.
- Site geometry needs a PostGIS mapping.
- Each aggregate root needs a `version` column, exposed to the API as an ETag.

## Considered options

1. Spring Data JPA (Hibernate) inside `adapter-persistence` only, with JPA entities as separate classes from domain aggregates and explicit mappers.
2. JPA annotations on domain classes.
3. `Spring Data JDBC`.

## Decision outcome

Chosen option: "Spring Data JPA in adapters only, with separate entities", because it keeps the domain free of JPA and still gives us Hibernate.

- JPA annotations on domain classes would put a JPA dependency in the domain, which the layer rules forbid.
- `Spring Data JDBC` would lose Hibernate `@TenantId` and Hibernate Spatial, which the isolation and geometry design depend on.

### Consequences

Good:

- Domain aggregates stay plain Kotlin and are tested without a database.
- Hibernate adds the tenant filter to each query and sets the tenant on each insert.
- Hibernate Spatial maps PostGIS geometry in the Site adapter.
- The `kotlin-jpa` and `allopen` plugins apply to adapter modules only.

Bad:

- Each aggregate needs a JPA entity and a mapper to write and maintain.
- Mappers without logic are not unit tested. Persistence adapter tests against real Postgres cover the mapping.

### Confirmation

A Konsist import allowlist fails `make verify` if a domain module imports Spring, JPA or Jackson.

## More information

- [ORM and migrations](../architecture/software-architecture.md#orm-and-migrations)
- [Tenant isolation](../architecture/software-architecture.md#tenant-isolation)
- [Testing strategy](../architecture/software-architecture.md#testing-strategy)
- Related: [002](002-hexagonal-architecture-with-ddd.md), [007](007-shared-schema-tenant-isolation.md)
