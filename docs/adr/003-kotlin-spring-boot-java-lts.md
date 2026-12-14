# 003. Kotlin with the latest Spring Boot and Java LTS

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers

## Context and problem statement

The backend needs a language and a framework. The domain model relies on type-safe IDs and SI quantities. Security and observability should come from standard Spring and AWS mechanisms, not custom frameworks.

## Decision drivers

- Passing the wrong ID or the wrong unit should not compile.
- The framework must supply the standard mechanisms the architecture names: an OAuth2 resource server, method security, Problem Details, Actuator and Spring Cloud AWS.
- Versions should be current at project start and change only by a deliberate pull request.

## Considered options

1. Kotlin on the latest stable Java LTS, with the latest Spring Boot.
2. Java on the same JVM and Spring Boot.

## Decision outcome

Chosen option: "Kotlin with the latest Spring Boot and Java LTS". The domain uses 1 Kotlin `@JvmInline value class` per ID type and per quantity, such as `Power` in W and `Energy` in Wh. Java offers no equivalent inline value class, so it would lose this compile-time check.

### Consequences

Good:

- A wrong ID or a wrong quantity is a compile error, not a runtime defect.
- Spring Boot supplies security, error handling, health endpoints and AWS integration without custom code.
- ktlint and detekt act as hard gates on style and complexity, with no baseline file.

Bad:

- JPA needs the `kotlin-jpa` and `allopen` plugins. We apply them to adapter modules only.
- Java, Kotlin and Spring Boot upgrades are manual work, each by a reviewed pull request.

### Confirmation

The JDK comes from Gradle toolchains, so the pinned version is the one every build uses. ktlint and detekt run in `make verify`.

## More information

- [Environments and deployment](../architecture/software-architecture.md#environments-and-deployment)
- [IDs](../architecture/software-architecture.md#ids) and [Units and time](../architecture/software-architecture.md#units-and-time)
- [Security and observability baseline](../architecture/software-architecture.md#security-and-observability-baseline)
