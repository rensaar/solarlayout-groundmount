# 014. Partner access by Clerk OAuth applications and customer access by Clerk org API keys

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers

## Context and problem statement

Besides the web app, 2 kinds of machine caller reach the backend. Partner apps act for a user. Customer scripts and integrations act for a tenant. We need to decide how these callers get tokens and how the backend verifies them.

## Decision drivers

- The domain must never see how a caller signed in.
- Partner apps need scopes and a consent screen.
- Customer scripts need keys scoped to their tenant.
- We should not build or run token issuing ourselves.

## Considered options

1. Clerk OAuth applications for partners, and Clerk org-scoped API keys for customers.
2. Our own authorisation server.

## Decision outcome

Chosen option: "Clerk OAuth applications and Clerk org API keys", because Clerk already issues both and the backend only verifies them. Our own authorisation server would be a second identity system to build and secure.

| Caller                            | Mechanism                                                                    | Verification in Spring                                          |
| --------------------------------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------- |
| The web app                       | Clerk session token (JWT, about 60 s life)                                   | Local, against the instance `JWKS`; `iss` and `azp` checked     |
| Partner apps acting for a user    | Clerk OAuth application access token (JWT), with scopes and a consent screen | Local, against `JWKS`                                           |
| Customer scripts and integrations | Clerk org-scoped API key                                                     | Call to Clerk `POST /api_keys/verify`, result cached 30 to 60 s |

### Consequences

Good:

- All 3 mechanisms produce the same `Principal` (tenant, subject, scopes).
- Spring Security has 1 authentication provider per token type.
- Only API keys with backend-issued scopes are accepted.

Bad:

- API key verification is a call to Clerk, so a revoked key may work until its cached result expires.
- Clerk OAuth refresh tokens do not expire, so revocation is part of the partner offboarding procedure.
- Rate limiting and an API gateway are deferred until partner access opens.

## More information

- [Machine and partner access](../architecture/software-architecture.md#machine-and-partner-access)
- [Security and observability baseline](../architecture/software-architecture.md#security-and-observability-baseline)
- Related: [008](008-clerk-as-identity-provider.md)
