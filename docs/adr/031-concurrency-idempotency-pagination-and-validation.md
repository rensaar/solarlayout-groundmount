# 031. Concurrency, idempotency, pagination and validation errors

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers
- Supersedes: none
- Amends: none; it gives the details the architecture document's REST API standards leave open

## Context and problem statement

The REST standards require an ETag on every aggregate with `If-Match` on changes, an `Idempotency-Key` on every create, cursor pagination with a `next` link, and 422 with field-level errors. They do not say how each works. Project is the first context to need all 4, and every later context copies it, so each behaviour is settled once here.

## Decision drivers

- 1 way to do each, shared by every context, with no per-context code beyond the contract.
- Tenant isolation holds for the stored idempotency records too.
- Every error text comes from a catalog and passes the voice linter (ADR 025).

## Considered options

1. The mechanisms below, in `web-support` and `persistence-support`.
2. Idempotency inside each create use case, in its own transaction.
3. Offset pagination (`page`, `size`).

## Decision outcome

Chosen option 1. Option 2 makes the replay atomic with the create, but repeats the same code in every use case that creates. Option 3 skips or repeats rows when rows are added between pages, and slows on deep pages.

**Concurrency:**

- The ETag is the aggregate's version, a strong tag: `"3"`. Responses that return an aggregate carry it.
- `PUT` and `DELETE` require `If-Match`. Without it: 428, `precondition-required`. With a tag that is no longer current: 412, `precondition-failed`.
- The use case compares the expected version; the `version` column guards the race between that check and the write.

**Idempotency:**

- A `POST` that creates accepts an `Idempotency-Key` of 1 to 255 visible ASCII characters. A request without one runs as usual.
- A filter in `web-support` stores each key with a SHA-256 fingerprint of the method, path and body, in `idempotency_record`, a tenant-owned table (`@TenantId`). Keys are each user's own: 2 people in a tenant may send the same key, and neither gets the other's response, which their role may not allow.
- The filter reads a body of at most 1 MiB and refuses a larger one with 413 before reading it whole. A response over 1 MiB is not kept. A create's body is a few kilobytes; site geometry arrives as file uploads, not through this filter.
- The same key and fingerprint again returns the first response: status, body, and the `Location` and `ETag` headers. The same key with another body: 422, `idempotency-key-reused`. A key whose first request has not finished: 409, `idempotency-key-in-use`.
- A 5xx response is not stored, so the client can retry. A record expires after 24 hours; an expired key starts again.
- The record and the change commit in separate transactions. A crash between them leaves the key in use until it expires; the client then sends a new key.

**Pagination:**

- `limit` from 1 to 200, default 50. `cursor` is opaque to the client: the last row's ID, base64url-encoded. Rows come newest first, by ID: UUIDv7 IDs sort by creation time to the millisecond, and in a fixed order within 1 millisecond, so no row is skipped or repeated between pages.
- The response holds `items` and `next`, the path of the next page, such as `/v1/projects?limit=50&cursor=AZ0sXgnL7xqm5mSFpwVJhQ`. `next` is absent on the last page. A cursor the server did not issue: 422 on the field `cursor`.

**Validation:**

- 422, `validation-failed`, with an `errors` extension: `[{"field": "name", "code": "too-long", "detail": "Use at most 120 characters."}]`.
- The codes are shared: `required`, `blank`, `too-long`, `not-positive`, `invalid`. The detail of each code comes from the problem catalog, with its limit as an argument.
- The contract's constraints (Bean Validation on the generated models) and the domain's rules raise the same codes, so a client sees 1 format whichever layer finds the error. A malformed body (not JSON, a wrong type) stays a 400.

### Consequences

Good:

- A new context gets all 4 behaviours from its contract and the shared modules.
- A retried create, after a timeout, never makes a second project.

Bad:

- Idempotency is not atomic with the change. The gap is small and visible to the client as a 409, never as a duplicate.
- The newest-first order is the only order until a resource needs another; each new order is a documented query parameter.

### Confirmation

Web adapter tests prove each status and header against the contract. A persistence test proves an idempotency record of 1 tenant is invisible to another.

## More information

- [REST API standards](../architecture/software-architecture.md#rest-api-standards)
- [ADR 018](018-rest-contract-first-api.md), [ADR 025](025-problem-details-catalog.md), [ADR 030](030-project-in-the-first-release.md)
