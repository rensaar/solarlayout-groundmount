# 028. Identity copy tables, the tenant scope, and the audit log and outbox

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers
- Supersedes: none
- Amends: ADR 023, the list of shared modules

## Context and problem statement

Phase 2 adds the local copy of identity data (`tenant`, `user_account`, `membership`), creates it on a caller's first request, and writes an audit entry and an outbox event in the same transaction as each change. Hibernate `@TenantId` filters every tenant-owned table by the current tenant, which it reads when a session opens. The questions: which of these tables are tenant-owned, how does provisioning write a new tenant's membership before the request's tenant is known, and where do the audit log and outbox live?

## Decision drivers

- Every tenant-owned table is filtered by `@TenantId`; a table outside the filter is a listed decision (ADR 007).
- With no tenant in scope, a tenant-owned query returns nothing and an insert fails: closed by default.
- Provisioning is idempotent: a retried or concurrent first request finds what the earlier one created.
- The audit log records staff actions on other tenants, so its rows cannot take their tenant from the caller's scope.

## Considered options

1. The split below: `tenant`, `user_account`, `audit_log` and `outbox` global with an explicit tenant column where they have one; `membership` tenant-owned; a `TenantScope` port.
2. Every table tenant-owned, with staff and provisioning writing through native SQL.

## Decision outcome

Chosen option: "the split below". Option 2 needs native SQL, which bypasses the filter and is banned outside 1 read adapter.

- **`tenant`** is global: it is the tenant itself, found by its Clerk organisation ID before any tenant is in scope. **`user_account`** is global: 1 user can belong to several tenants. Neither holds a tenant's work.
- **`membership`** is tenant-owned (`@TenantId`). It is the first table the cross-tenant isolation test covers.
- **Provisioning** runs in 3 short transactions, each idempotent: the user, then the tenant, then the membership inside `TenantScope.runAs(tenantId)`. A concurrent first request that loses a race on a unique Clerk ID reads the winner's row.
- **The current tenant** is a holder in `persistence-support`. The security filter sets it from the token for the request; Hibernate's tenant resolver reads it. With no tenant set, it returns the nil UUID, which matches no row.
- **`audit_log` and `outbox`** are global, append-only, with a nullable `tenant_id` column set from the event. Both are written by the `audit` context's persistence adapter, through the `EventLog` port, in the same transaction as the change. No relay publishes the outbox yet; phase 6 adds it.
- **Context modules:** `identity-access` has adapters only, `adapter-web` (token checks and the request's actor) and `adapter-clerk` (the Backend API), because the tenancy context owns the identity copy and the use cases. `audit` has `adapter-persistence` only, behind the `EventLog` port.
- **Spring Modulith:** a detection strategy (`ContextApiDetection`) publishes each context's `application` and `domain` packages as its API, so 1 context's adapter may call another context's use cases, never its adapters.
- **New shared modules:** `application-support` (plain Kotlin: `Actor`, `UseCase`, `Access`, and the `Transactions`, `TenantScope` and `EventLog` ports) and `persistence-support` (Spring: the tenant holder and resolver, and the port implementations).

### Consequences

Good:

- Tenant isolation stays in Hibernate for every table that holds a tenant's work.
- A request with no tenant reads nothing instead of everything.

Bad:

- 4 global entities are listed in the architecture rules. Each addition there needs review.
- Provisioning is 3 transactions, not 1. A failure between them leaves a user with no membership, which the next request completes.

### Confirmation

The tenant-entity Konsist rule lists the 4 global entities. A persistence test proves that tenant A cannot read or write tenant B's memberships. An application test proves that provisioning twice creates nothing new.

## More information

- [Tenant isolation](../architecture/software-architecture.md#tenant-isolation), [Audit and events](../architecture/software-architecture.md#audit-and-events)
- [ADR 007](007-shared-schema-tenant-isolation.md), [ADR 009](009-local-read-only-identity-copy.md), [ADR 023](023-module-layout-additions.md), [ADR 026](026-permission-checks-in-use-cases.md)
