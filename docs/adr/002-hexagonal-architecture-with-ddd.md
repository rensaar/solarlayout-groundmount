# 002. Hexagonal architecture with DDD and a Gradle module per context and layer

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers

## Context and problem statement

Domain-driven design and hexagonal architecture are non-negotiables from the first commit. The domain must depend on nothing, and adapters must depend on ports. We need a code structure in which the build, not memory, keeps these rules.

## Decision drivers

- The domain must stay free of Spring, JPA, Jackson and adapters.
- Domain and application tests must run without Spring.
- The direction of each dependency must be checked by the build.
- A new context must be added the same way as the first one.

## Considered options

1. A Gradle multi-module build with 1 module group per bounded context and 4 layers inside each.
2. Package-only layering: layers as packages inside shared modules.

## Decision outcome

Chosen option: "Gradle module per context and layer", because Gradle module dependencies make a wrong import fail to compile. Package-only layering relies on conventions and tests alone to stop a wrong import.

Each context has `domain`, `application`, `adapter-web` and `adapter-persistence`. A `shared-kernel` holds IDs, quantities, `TenantId`, time and result types. `bootstrap` wires the application.

| Layer       | May depend on                     | Must not depend on                |
| ----------- | --------------------------------- | --------------------------------- |
| domain      | shared-kernel, Kotlin stdlib, JTS | Spring, JPA, Jackson, any adapter |
| application | domain, shared-kernel             | Spring web, JPA, adapters         |
| adapter-\*  | application, domain               | another context's adapters        |
| bootstrap   | everything                        | nothing depends on it             |

### Consequences

Good:

- Domain logic is tested in milliseconds, with no Spring context.
- Spring reaches the application layer only through `@Transactional` and constructor injection, by a thin annotation allowlist.
- A type enters the shared kernel only when 3 or more contexts need it and it carries no context's business rules.

Bad:

- The build has many modules. Convention plugins in `build-logic` and the `make new-context` scaffold keep their setup consistent.

### Confirmation

Gradle module dependencies, Konsist (including an import allowlist for domain modules), ArchUnit and Spring Modulith verification run in `make verify`.

## More information

- [Module and code structure](../architecture/software-architecture.md#module-and-code-structure)
- [Guardrails and CI](../architecture/software-architecture.md#guardrails-and-ci)
- Related: [001](001-modular-monolith.md)
