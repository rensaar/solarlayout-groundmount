# 026. Permission checks and transactions in plain code inside each use case

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers
- Supersedes: none
- Amends: ADR 012, "Method security (`@PreAuthorize`) on application use cases"; the architecture document, "Security and observability baseline", the same line; the architecture document, "Module and code structure", the `@Transactional` allowance in the application layer

## Context and problem statement

ADR 012 puts `@PreAuthorize` with a permission name on each use case. ADR 023 keeps application classes free of Spring annotations, and the testing strategy proves permission checks in application tests without Spring. `@PreAuthorize` and `@Transactional` work only through a Spring proxy, and use cases are final Kotlin classes that bootstrap creates with `@Bean` methods. The question: how does a use case check the caller's permission and run in a transaction, so that both hold for every caller?

## Decision drivers

- Every use case checks a permission, and the build fails when one does not.
- Application tests prove each check in milliseconds, without Spring.
- The check works the same for an HTTP request, an asynchronous job, an outbox consumer and staff viewing as a tenant.
- A check never fails silently. A proxy skips its check on a call from inside the same class, from a class that is not a bean, or on a thread with no security context.
- The use case already needs the caller for `created_by`, `updated_by` and the audit log, so there should be 1 source for who is acting.

## Considered options

1. The caller is an explicit `Actor` argument. A small `UseCase` base type checks the use case's declared `Access` before its body runs. Transactions and the tenant scope are ports.
2. `@PreAuthorize` and `@Transactional` on use cases, as ADR 012 and the architecture document say.

## Decision outcome

Chosen option: "explicit Actor, declared access, transactions as a port".

- **`Actor`** (module `application-support`): the tenant, the user, the permissions and whether the caller is staff. Every use case that a person or a job runs takes it as its first argument.
- **`UseCase<C, R>`**: declares its `Access`, either `Access.Requires(permission)` or `Access.AnyMember`. Its `invoke(actor, command)` is final: it checks the access, then calls the protected `execute`. A use case cannot skip the check.
- **`Permission`** (shared kernel): 1 enum of permission names, such as `member:invite`. Code checks permissions, never roles (ADR 012 stands). The mapping from roles to permissions stays in 1 place, `RolePermissions` in the tenancy domain, beside the memberships that hold the roles.
- **Transactions:** a `Transactions` port with `read` and `write`, implemented with Spring's `TransactionTemplate` in `persistence-support`. **Tenant scope:** a `TenantScope` port that runs a block as 1 tenant, for the moments before the request's own tenant is known, such as provisioning a new member.
- **Spring Security** still does the coarse layer: it verifies the token, rejects unauthenticated requests and requests from a session with no organisation, and refuses `/v1/admin/**` to anyone who is not staff.

Option 2 lost because the annotations do not reach our classes as they are built: Kotlin classes are final, `allopen` is limited to adapter modules, and a proxy that is not applied skips the check without an error. It would also need a made-up security context for every asynchronous job.

### Consequences

Good:

- The application layer has no Spring import at all, not even `@Transactional`.
- An application test proves a check with a fake actor in milliseconds.
- Jobs in phases 6 and 8 build an explicit `Actor`; nothing depends on a thread-local security context.
- Permission names are enum values, so a misspelt permission fails to compile.

Bad:

- This is a house pattern, not Spring's standard. `docs/how-to/add-an-endpoint.md` (phase 3) teaches it.
- Every use case signature carries an `Actor`. Controllers get it from 1 accessor in `web-support`.
- A use case that runs without an actor, such as `GetBuildInfo` or resolving the caller's membership during sign-in, is listed by name in the architecture rules, where review sees it.

### Confirmation

A Konsist rule fails `make verify` when a class in an application layer has an `invoke` operator and neither extends `UseCase` nor is listed as running without an actor. A planted fixture proves the rule. Application tests prove each use case's access.

## More information

- [ADR 012](012-permission-based-authorisation.md), [ADR 023](023-module-layout-additions.md)
- [Authorization](../architecture/software-architecture.md#authorization), [Testing strategy](../architecture/software-architecture.md#testing-strategy)
