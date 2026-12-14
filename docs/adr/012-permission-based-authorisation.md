# 012. Permission-based authorisation, with roles mapped to permissions in 1 place

- Status: Accepted; its mechanism (`@PreAuthorize`) is amended by [026](026-permission-checks-in-use-cases.md)
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers

## Context and problem statement

Tenants have 3 roles: admin, member and viewer. The first release runs with 1 admin user per tenant, but the model must support many users. We need to decide what the code checks when it authorises an action.

## Decision drivers

- The model must support full B2B from day one, with roles that may change later.
- Authorisation must not depend on who created a record.
- The tenant must come from the token, never from a path or query parameter.
- Every application use case must carry a permission check.

## Considered options

1. Checks on permissions, with roles mapped to permissions in 1 place.
2. Role checks in code.

## Decision outcome

Chosen option: "permission-based authorisation". Code checks permissions such as `project:create`, `revision:issue` and `equipment:manage`, never roles or ownership. A mapping in 1 place turns roles into permissions. Role checks in code would spread role names across use cases.

Method security (`@PreAuthorize`) on application use cases uses permission names, not role names. The tenant comes from the token (`org_id`).

### Consequences

Good:

- Adding or changing a role changes the mapping, not the use cases.
- Each record carries `created_by` and `updated_by` (`usr_`) for audit, without granting rights.
- In the first release the single admin holds all permissions.

Bad:

- Each new use case needs a named permission and an entry in the mapping.

### Confirmation

A Konsist rule on use case classes fails `make verify` when a use case has no permission check. Application tests prove the permission checks.

## More information

- [Authorization](../architecture/software-architecture.md#authorization)
- [Security and observability baseline](../architecture/software-architecture.md#security-and-observability-baseline)
- [Guardrails and CI](../architecture/software-architecture.md#guardrails-and-ci)
