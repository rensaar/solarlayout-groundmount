# 034. Admin and member are the only tenant roles

- Status: Accepted
- Date: 15 Dec 2026
- Deciders: the product owner, with the 2 platform engineers
- Supersedes: the role parts of [ADR 027](027-clerk-sign-up-and-session-tokens.md) (the custom role `org:viewer`) and the viewer column of [ADR 030](030-project-in-the-first-release.md)'s permission table
- Amends: architecture, "Tenants and users" (tenant roles)

## Context and problem statement

The architecture gives a tenant 3 roles: admin, member and viewer. Admin and member are Clerk's built-in organisation roles; viewer is a custom role, `org:viewer`. ADR 027 notes that custom roles need Clerk's paid B2B Authentication add-on in production. The question is whether the first release keeps a read-only role at that cost.

## Decision drivers

- Clerk's built-in roles cost nothing extra in production.
- No customer has asked for a read-only person; no Clerk instance has a membership with the viewer role.
- Code checks permissions, never roles (ADR 012), so a role can come back without changing the use cases.
- The web app shows only what a person can reach: a state no role reaches cannot be seen, tested or reviewed.

## Considered options

1. Admin and member only; a token with any other role is refused.
2. Keep the viewer role and pay for the add-on in production.

## Decision outcome

Chosen option 1. The add-on pays for a role no customer uses yet.

- **Roles and permissions:** an admin holds every permission; a member holds every permission but `member:invite`. `RolePermissions` maps the 2 roles; permission names do not change.
- **Session tokens:** a token whose `o.rol` is not `admin` or `member`, `viewer` included, is refused with the existing access-denied problem.
- **Data:** a new migration narrows `membership.role` to `admin` and `member`. No row held `viewer`.
- **Contract:** the `Role` enum in `contracts/tenancy.yaml` lists `admin` and `member`.
- **Web app:** both roles create and change projects and equipment, so the screens drop their read-only states: the empty states for a person who cannot create, the read-only notes, the locked project form and the permission reads that chose between them. The global catalog stays read-only in the app; that follows from the catalog, not the role.
- **Clerk:** a person deletes `org:viewer` from the development instance's roles once this is merged.

### Consequences

Good:

- No add-on cost for roles in production.
- Every screen state a tenant user can reach is one a test or a reviewer can see; each page makes 1 fewer API call.

Bad:

- No one in an organisation can be given read-only access. A role that needs it comes back through a new ADR, with its permissions in `RolePermissions` and its screen states rebuilt from the permissions in `/v1/me`.
- If a permission is ever withheld from a role, its buttons still show until the screens read permissions again; the API refuses the action with `403`, and the screen shows the problem.

### Confirmation

`RolePermissionsTest` checks each role's permissions; `ApiSecurityTest` checks that a role the platform does not know is refused.

## More information

- [The architecture document](../architecture/software-architecture.md), "Tenants and users".
- [ADR 012](012-permission-based-authorisation.md), [ADR 027](027-clerk-sign-up-and-session-tokens.md), [ADR 030](030-project-in-the-first-release.md), [ADR 032](032-equipment-catalog-in-the-first-release.md).
- Issue: https://github.com/rensaar/solarlayout-groundmount/issues/10
