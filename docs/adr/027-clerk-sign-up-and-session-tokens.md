# 027. Clerk sign-up, organisation settings and session token checks

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers
- Supersedes: none
- Amends: none; it records how ADR 008 and ADR 013 are set up in Clerk

## Context and problem statement

The architecture says a self-signup user gets a new tenant as its admin, has no personal account, and cannot create a second organisation. Roles are admin, member and viewer. Staff carry `platformRole` in Clerk public metadata, exposed as a session token claim. Clerk's settings decide most of this, and the backend's token checks decide the rest. The question: which Clerk settings and which token checks implement it, using Clerk's own flows where they exist?

## Decision drivers

- Use Clerk's built-in flow for required organisation membership rather than a sign-up step of our own.
- Each environment's Clerk application is set up the same way, by a written procedure.
- The backend accepts only a token that names an active organisation.

## Considered options

1. Clerk's settings below, with the token checks below.
2. Personal accounts on, with a sign-up step of our own that creates the organisation through the Backend API.

## Decision outcome

Chosen option: "Clerk's settings, with the token checks below". Option 2 adds a screen and an API call that Clerk now provides.

**Clerk settings** (organisation settings and the Sessions page, for each environment):

- B2B application; **Membership required**; personal accounts off.
- **Create first organization automatically** on, with Clerk's default naming rules. The user becomes its admin (`org:admin` is the creator role).
- **Allow user-created organizations** on, with an **Organization limit** of 1. The automatic first organisation uses the 1. Turning user-created organisations off might stop the automatic one; Clerk's documentation does not say.
- **Allow new members to delete organizations** off. Deleting a tenant is a platform action, not a profile screen's.
- Roles: `org:admin` (creator role), `org:member` (default role) and the custom role `org:viewer`, all in the default role set. The backend maps each to permissions (ADR 012).
- Session token claim `platformRole` set to `{{user.public_metadata.platformRole}}`.
- Sign-in and sign-up by email code. **Sign-up with password** is off, to stop abuse; a person proves their address before an account exists.

**Token checks** (Spring Security resource server):

- Signature against the instance's JWKS, at the Frontend API URL plus `/.well-known/jwks.json`.
- `iss` equals the Frontend API URL. `azp` is 1 of the configured web app origins.
- `exp` and `nbf`, with Clerk's 5 seconds of clock skew.
- A token whose `sts` claim is present and is not `active` (Clerk sends `pending` while a session task, such as choosing an organisation, is open), or that has no `o` (organisation) claim, is refused with a problem that says to choose an organisation. `o.rol` (`admin`, `member` or `viewer`, without the `org:` prefix) gives the role.
- A token with an `act` claim (Clerk impersonation) is refused with 403 until phase 8 builds staff impersonation with its audit trail.

**Web app:**

- Clerk's prebuilt components (`<SignIn>`, `<SignUp>`, `<UserButton>`), each session task included, styled only through Clerk's `appearance` options: the design system's theme variables, square corners, no shadows and no animations. Clerk's headings come from the message catalog through `localization`.
- The components are bundled at the pinned version of `@clerk/ui` (the `ui` prop), not loaded from Clerk's CDN, so a Clerk release cannot change a screen until the dependency is upgraded.

### Consequences

Good:

- Sign-up needs no code of ours beyond Clerk's components.
- A user with no organisation, such as one who left their only one, cannot reach tenant data.

Bad:

- **Cost in production:** custom roles (`org:viewer`) need Clerk's B2B Authentication add-on in production; development is free. Phase 9 budgets it, or drops the viewer role until a customer needs it.
- Organisations allow 5 members by default and at most 20 without the add-on. The first release runs with 1 admin per tenant, so this does not bind yet.
- The organisation limit of 1 is not visible in the configuration that the Clerk connector reads. The phase 2 walkthrough confirms it with a real sign-up.

### Confirmation

Backend tests sign tokens with a test key and prove that each check above refuses a bad token. The phase walkthrough signs in a new user and shows the new tenant and its admin. A shared test user with a fixed code serves people and agents locally ([sign in as the test user](../how-to/sign-in-as-the-test-user.md)).

## More information

- [Identity, tenancy and access](../architecture/software-architecture.md#identity-tenancy-and-access)
- [ADR 008](008-clerk-as-identity-provider.md), [ADR 012](012-permission-based-authorisation.md), [ADR 013](013-staff-role-and-admin-api.md)
- Clerk: [organisation settings](https://clerk.com/docs/guides/organizations/configure), [session tokens](https://clerk.com/docs/guides/sessions/session-tokens), [manual JWT verification](https://clerk.com/docs/guides/sessions/manual-jwt-verification)
