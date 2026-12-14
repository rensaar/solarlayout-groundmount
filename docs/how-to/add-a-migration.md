# Add a migration

The schema changes only through Flyway SQL migrations (ADR 005). Each context keeps its own in its persistence module; Flyway runs them all, in version order, from 1 history table.

## 1. Find the next version

Versions are global across contexts. List them and take the next number:

```bash
find backend -path '*db/migration/*.sql' -not -path '*/build/*' | sort -t V -k2 -n
```

## 2. Write it

Put the file in the module that owns the table: `backend/contexts/<context>/adapter-persistence/src/main/resources/db/migration/V<n>__<what>.sql`, as `V5__project.sql`. Shared mechanics live in `persistence-support` (`V4__idempotency_record.sql`).

Start with a comment that says what the change is for and names its ADR. Then:

- **A tenant-owned table** has `tenant_id uuid NOT NULL CHECK (tenant_id <> '00000000-0000-0000-0000-000000000000')`. The CHECK refuses the nil tenant Hibernate writes when no tenant is in scope. It has no foreign key to another context's table: contexts share no tables.
- **IDs** are `uuid` primary keys; the API shows them as TypeIDs.
- **Quantities** are SI, with the unit in the column name: `contracted_capacity_ac_w`.
- **Timestamps** are `timestamptz`, in UTC; `created_at`, `created_by`, `updated_at` and `updated_by` come from the `Stamp` embeddable.
- **A table people change** has `version bigint NOT NULL DEFAULT 0` (ADR 031).
- **Limits** the domain enforces are repeated as `CHECK`s, with the same numbers: the database refuses what the domain would.
- **Indexes** serve the queries the repository makes, such as `(tenant_id, id DESC)` for a list paged newest first.

A new column on an existing table is an `ALTER TABLE` that adds it, in a new file, nullable or with a default so that existing rows stay valid:

```sql
-- A project's site location, as people describe it (ADR 030).
ALTER TABLE project
    ADD COLUMN site_location text CHECK (length(site_location) BETWEEN 1 AND 200);
```

## 3. Never change one on `main`

A migration that has reached `main` is history: databases have run it. Change the schema with a new migration instead. `./scripts/check-migrations.sh` (in `make verify`) fails when a branch changes, renames or deletes one that `main` has. Until a migration reaches `main`, edit it freely.

## 4. Map it and test it

Map the columns in the module's JPA entity (`@TenantId` on the tenant column, `@Version` on the version), and cover the change in the module's persistence test, which runs against PostGIS through Testcontainers (`ProjectPersistenceTest`). `make dev` and `make dev-agent` apply new migrations when the backend starts; `make db-reset-agent` starts the agent's database empty.

## 5. Check

```bash
make verify
```
