# 025. Problem Details from a message catalog, with URN problem types

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers
- Supersedes: none
- Amends: none

## Context and problem statement

The architecture says every error is an RFC 9457 problem whose `title` and `detail` come from the Kotlin message catalog. No exception text may reach a client. Each problem needs a `type` URI. Spring Boot's own error handling writes exception messages and its own titles, and errors raised before a controller (a filter's `sendError`) take another path.

## Decision drivers

- 1 code path writes every error body, whatever raised the error.
- Every word a client reads comes from a catalog that the voice linter checks.
- Problem types are stable identifiers, not links that must resolve.

## Considered options

1. A `@RestControllerAdvice` and an `ErrorController`, both writing problems from catalog codes; `type` is `urn:solarlayout:problem:<code>`.
2. Spring's built-in `ProblemDetail` support (`spring.mvc.problemdetails.enabled`), with message source overrides.
3. `type` as an HTTPS URL to a documentation page.

## Decision outcome

Chosen option: "advice and error controller writing from the catalog, with URN types".

- `ProblemFactory` builds each problem from a code: `type` `urn:solarlayout:problem:<code>`, `title` and `detail` from `problem.<code>.title` and `.detail` in the catalogs, `instance` the request path.
- `ProblemDetailsAdvice` replaces the body of every Spring MVC exception and turns any other exception into `internal-error`, logging it with its stack trace.
- `ProblemErrorController` answers `/error` (a filter's `sendError`, a servlet error) the same way.
- Each context adds its own `ProblemCatalog` bean, `messages/<context>-problems.properties`. `web-support` holds the generic codes.
- Spring's built-in Problem Details support is off. It writes exception text into `detail`.
- An HTTPS type URL needs a public documentation site. The URN can map to 1 later without changing clients.

### Consequences

Good:

- Clients branch on `type`, which stays stable when wording changes.
- `ProblemDetailsTest` proves that no exception text or secret reaches a client, for errors raised in a controller, the framework and a filter.

Bad:

- A new error code needs a catalog entry before it can be used. This is intended.

## More information

- [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457)
- `contracts/shared.yaml` defines the `Problem` schema every contract refers to.
