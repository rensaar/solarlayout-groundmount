# 008. Clerk as identity provider, with a tenant as a Clerk organisation

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers

## Context and problem statement

The platform must authenticate customer users, staff, partner apps and customer scripts. Each customer is a tenant with members and roles. We need to decide who authenticates callers and how a tenant maps to the identity model.

## Decision drivers

- People and machines both need to sign in: browser sessions, OAuth applications and API keys.
- Tenants, memberships, roles and invitations must exist from day one.
- Vendors should be replaceable within reason: a switch should be a project, not a rewrite.
- The platform, not the identity provider, is the system of record for the product.

## Considered options

1. Clerk as the identity provider, with each tenant as a Clerk organisation.
2. A self-hosted identity server.

## Decision outcome

Chosen option: "Clerk, with tenant as a Clerk organisation". Clerk authenticates people and machines. Clerk is infrastructure, not the system of record: the platform keeps its own users, tenants and memberships. A self-hosted identity server would leave the 2 engineers to run and secure it.

- Each tenant has its own ID (`ten_`), mapped once to the Clerk organisation ID.
- A self-signup creates a new tenant, and the user becomes its admin.
- Tenant roles (admin, member, viewer) are held as Clerk organisation roles.
- Clerk sits behind the `IdentityProviderPort`.

### Consequences

Good:

- Session tokens, OAuth applications, org-scoped API keys, actor tokens for impersonation and webhooks come from 1 provider.
- Local, staging and production each have a separate Clerk application.

Bad:

- Clerk is hosted, so local work needs internet access.
- Calls to the Clerk Backend API need retries, backoff on `HTTP 429` and a circuit breaker.
- Enterprise SSO and MFA are out of scope for now.

## More information

- [Identity, tenancy and access](../architecture/software-architecture.md#identity-tenancy-and-access)
- [Async work, files and integration on AWS](../architecture/software-architecture.md#async-work-files-and-integration-on-aws)
- [Environments and deployment](../architecture/software-architecture.md#environments-and-deployment)
- Related: [009](009-local-read-only-identity-copy.md), [010](010-own-ids-mapped-to-clerk-ids.md)
