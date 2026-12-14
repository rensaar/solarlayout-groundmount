# 009. Local read-only copy of identity data, with Clerk as the source of truth

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers

## Context and problem statement

The platform keeps its own users, tenants and memberships, but Clerk owns name, email, memberships and roles. Clerk's profile and organisation screens change Clerk directly. We need to decide how the platform holds identity data and keeps it current.

## Decision drivers

- Clerk must be the master, because its own screens change identity data.
- Product data must reference local users and tenants, not reach Clerk at query time.
- A stale local copy must never grant access.
- Missed or late events must not leave the copy wrong for long.

## Considered options

1. A local read-only copy in `user_account`, `tenant` and `membership`, synced by webhooks, just-in-time provisioning and nightly reconciliation.
2. Runtime joins with Clerk.
3. 2-way sync between the platform and Clerk.

## Decision outcome

Chosen option: "local read-only copy". Application code never edits these rows directly. A change goes to Clerk through the `IdentityProviderPort`, and the copy updates from Clerk. 2-way sync was rejected because Clerk must stay the master.

Sync uses 3 mechanisms:

- Clerk webhooks are the main path. They are verified with Svix, processed idempotently, and events older than `idp_updated_at` are dropped.
- Just-in-time provisioning runs on the first request from an unknown user or organisation.
- A nightly reconciliation job corrects drift.

### Consequences

Good:

- Authorisation never reads the copy. Roles and tenant come from the token on each request, so a stale copy cannot grant access.
- Avatars stay in Clerk as URLs, so the platform stores no images for users.

Bad:

- The copy can lag Clerk until a webhook arrives or reconciliation runs.
- 3 sync paths must be built and tested. Webhooks and reconciliation arrive in phase 8.

### Confirmation

The phase 8 exit check: removing a member in Clerk updates the local copy within seconds.

## More information

- [The local copy of identity data](../architecture/software-architecture.md#the-local-copy-of-identity-data)
- [Phases](../architecture/software-architecture.md#phases)
- Related: [008](008-clerk-as-identity-provider.md), [010](010-own-ids-mapped-to-clerk-ids.md)
