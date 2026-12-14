# 018. Contract-first API with OpenAPI 3.1

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers

## Context and problem statement

The web app, partner apps and customer scripts call the backend through its API. The web app uses a generated TypeScript client. We need 1 set of API standards, and a way to keep the server, the client and the documentation in step.

## Decision drivers

- The contract must be reviewed before the code that serves it.
- The server and the TypeScript client must both be checked against the contract.
- Errors must be predictable and follow Rensaar Voice.
- Concurrent edits and retried requests must be safe.

## Considered options

1. A contract-first API with OpenAPI 3.1, RFC 9457 errors, ETags, idempotency keys and cursor pagination.
2. A code-first API, with the contract generated from the controllers.

## Decision outcome

Chosen option: "contract-first API with OpenAPI 3.1". The OpenAPI document in `contracts/` is written and reviewed before the controller. A code-first API would let the code define the contract without a review of it first.

| Topic               | Standard                                                                                |
| ------------------- | --------------------------------------------------------------------------------------- |
| Versioning          | Major version in the path (`/v1`); a breaking change means `/v2`.                       |
| Errors              | RFC 9457 Problem Details; `title` and `detail` from the Kotlin message catalog.         |
| Validation          | 422 with a field-level list in the `errors` extension.                                  |
| Concurrency         | `ETag` on each aggregate; `If-Match` on `PUT`, `PATCH` and `DELETE`; 412 on a mismatch. |
| Idempotency         | `Idempotency-Key` on each `POST` that creates; replays return the first response.       |
| Pagination          | Cursor based, `limit` default 50, maximum 200, with a `next` link.                      |
| IDs, time and units | TypeID strings, ISO 8601 UTC timestamps, SI quantities as objects.                      |

### Consequences

Good:

- openapi-generator `kotlin-spring` generates server interfaces, and openapi-typescript with openapi-fetch generates the client.
- No exception text reaches a client.

Bad:

- Each API change starts with an edit to the contract, before any code.
- Rate limiting and an API gateway are deferred until partner access opens.

### Confirmation

OpenAPI validation runs in `make verify`, and the generated TypeScript client is compiled in the same build.

## More information

- [REST API standards](../architecture/software-architecture.md#rest-api-standards)
- [Local tooling](../architecture/software-architecture.md#local-tooling)
- [Guardrails and CI](../architecture/software-architecture.md#guardrails-and-ci)
