# 023. Module layout additions: adapter-runtime, web-support, test-support and wiring in bootstrap

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers
- Supersedes: none
- Amends: ADR 002, the list of each context's modules

## Context and problem statement

ADR 002 gives each context `domain`, `application`, `adapter-web` and `adapter-persistence`. Phase 1 builds the first context, `system`, which serves `GET /v1/build-info`. Its data comes from the build metadata in the jar, not from a database. Problem Details and contract tests are needed by every context's web adapter. Use cases must be beans without Spring in the application layer.

## Decision drivers

- A context has only the modules it needs, and each adapter is named after what it adapts.
- Code shared by every web adapter lives in 1 place, outside every context.
- The application layer stays free of Spring annotations.

## Considered options

1. Add the modules below and wire use cases in `bootstrap`.
2. Put the build metadata reader in `adapter-persistence`, Problem Details in the shared kernel, and annotate use cases with `@Service`.

## Decision outcome

Chosen option: "add the modules and wire use cases in bootstrap".

- **`adapter-<what>`:** a context has an adapter module only for what it adapts. `system` has `adapter-web` and `adapter-runtime` (the running build, from Spring Boot's `BuildProperties`). A context with tables adds `adapter-persistence`.
- **`web-support`:** shared by every `adapter-web`: the Problem Details advice, the error controller and the generic problem catalog. It depends on Spring Web, never on a context.
- **`test-support`:** test helpers for every module: the PostGIS Testcontainers configuration and `ApiContract`, which checks a MockMvc exchange against the OpenAPI contract.
- **Wiring:** application use cases are plain Kotlin classes. Each context has 1 `@Configuration` in `bootstrap`, in its own package (`com.rensaar.solarlayout.system.SystemWiring`), that makes them beans. Adapters are `@Component` or `@RestController`.

The shared kernel holds only the domain's own types (IDs, quantities, time), so Spring code stays out of it.

### Consequences

Good:

- The Konsist and ArchUnit rules stay simple: `domain` and `application` import no Spring, and only `@Transactional` is allowed in `application`.
- Spring Modulith sees 1 module per context in `bootstrap`.

Bad:

- Adding a use case touches 2 modules: the class in `application`, its bean in `bootstrap`.

## More information

- [ADR 002](002-hexagonal-architecture-with-ddd.md)
- `backend/settings.gradle.kts` lists the modules; `DEVELOPMENT.md` describes the convention plugins.
