# 013. Staff role in Clerk publicMetadata, with an admin API under /v1/admin

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers

## Context and problem statement

Internal staff support tenants and own the global equipment catalog. They need rights that no tenant role gives, and a way to see a tenant's view. We need to decide how staff are modelled and how their API is separated.

## Decision drivers

- Staff rights must not be grantable by a tenant.
- Hiding admin screens in the UI must not be the control.
- Each staff action must be audited.
- Staff must be able to act as a tenant for support, on the record.

## Considered options

1. An app-level staff role in Clerk user `publicMetadata`, with an admin API under `/v1/admin/**`.
2. Staff as an internal tenant.

## Decision outcome

Chosen option: "staff role in `publicMetadata` and an admin API under `/v1/admin`". The staff role is `platformRole: "staff_admin"`, set only by the backend and exposed as a session token claim. Staff are not modelled as a tenant.

- The admin API lives under `/v1/admin/**`, with its own authorisation rules and a separate OpenAPI tag.
- Admin screens sit in their own Next.js route group. Admin code is never shipped to customer routes.
- Staff accounts are limited to the company email domain.
- View as tenant uses Clerk actor (impersonation) tokens.

### Consequences

Good:

- Tenant data and staff rights stay separate; no tenant holds staff members.
- Each staff action, including view as tenant, is recorded in the audit log.
- Staff cross-tenant reads go through a separate, explicitly named read path.

Bad:

- MFA for staff is deferred, and must be in place before partner access opens.
- The admin API needs its own authorisation rules, kept apart from tenant permissions.

### Confirmation

The phase 2 exit check includes a staff-only endpoint test. The phase 8 exit check: an impersonated action appears in the audit log.

## More information

- [Internal staff](../architecture/software-architecture.md#internal-staff)
- [Tenant isolation](../architecture/software-architecture.md#tenant-isolation)
- [Phases](../architecture/software-architecture.md#phases)
- Related: [012](012-permission-based-authorisation.md)
