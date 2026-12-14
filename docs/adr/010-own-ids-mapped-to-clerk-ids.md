# 010. Own user and tenant IDs mapped to Clerk IDs

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers

## Context and problem statement

Users and tenants exist both in Clerk and in the platform. Product records reference them, for example in `created_by` and `updated_by`. We need to decide which ID is the primary key for users and tenants.

## Decision drivers

- Clerk sits behind a port, and a switch of vendor should be a project, not a rewrite.
- IDs follow 1 format across the platform.
- Platform IDs should not be confused with Clerk IDs.

## Considered options

1. Own IDs (`usr_`, `ten_`), each mapped once to the Clerk ID.
2. Clerk IDs as primary keys.

## Decision outcome

Chosen option: "own IDs mapped to Clerk IDs". Each user has its own ID (`usr_`), mapped once to the Clerk user ID in `user_account.idp_ref`. Each tenant has its own ID (`ten_`), mapped once to the Clerk organisation ID in `tenant.idp_ref`.

Clerk IDs as primary keys would tie every table that references a user or tenant to Clerk's ID format.

### Consequences

Good:

- Product data references platform IDs only, so a change of identity provider touches the mapping, not each table.
- The prefixes `usr_` and `ten_` avoid Clerk's own (`user_`, `org_`), so the 2 kinds of ID cannot be mixed up.
- Users and tenants use the same TypeID format as other IDs.

Bad:

- The platform must store and keep the mapping in the `idp_ref` columns.
- Just-in-time provisioning must create the mapping on the first request from an unknown user or organisation.

## More information

- [Tenants and users](../architecture/software-architecture.md#tenants-and-users)
- [IDs](../architecture/software-architecture.md#ids)
- Related: [008](008-clerk-as-identity-provider.md), [011](011-typeid-over-uuidv7.md)
