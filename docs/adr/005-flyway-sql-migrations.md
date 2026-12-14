# 005. Flyway with SQL migrations

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers

## Context and problem statement

The database schema changes as slices are added. We need 1 way to version, review and apply those changes. It must stay safe while the previous application version still runs.

## Decision drivers

- Migrations should be plain SQL, reviewed in a pull request like any other code.
- The whole database needs 1 migration history.
- A merged migration must never change.
- Migrations run with a separate role, as a separate step before the new version takes traffic.

## Considered options

1. Flyway with versioned SQL scripts.
2. Liquibase.

## Decision outcome

Chosen option: "Flyway with versioned SQL scripts", because it meets the drivers with plain SQL and 1 version history. Liquibase is the main alternative we rejected.

The rules that go with it:

- Scripts never change after merge.
- `ddl-auto` is `validate` in every environment, so Hibernate never changes the schema.
- Flyway runs with a separate migration role. The application role cannot alter the schema.
- Every migration stays compatible with the previous application version.

### Consequences

Good:

- The schema is defined in SQL files in the repository, with 1 history for all contexts.
- The previous application version keeps working against the migrated schema.

Bad:

- A wrong migration cannot be edited after merge. It is fixed by a new migration.
- Each migration must be designed to stay compatible with the previous application version.

### Confirmation

A checksum check against main fails `make verify` when a merged script changes. Persistence adapter tests run the Flyway scripts against Testcontainers Postgres.

## More information

- [ORM and migrations](../architecture/software-architecture.md#orm-and-migrations)
- [Environments and deployment](../architecture/software-architecture.md#environments-and-deployment)
- [Guardrails and CI](../architecture/software-architecture.md#guardrails-and-ci)
