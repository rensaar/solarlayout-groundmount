# Backend: standing rules

Rules for the Gradle build in `backend/`, on top of the
[root `CLAUDE.md`](../CLAUDE.md). Commands, versions and troubleshooting are in
[`DEVELOPMENT.md`](../DEVELOPMENT.md); the design is in the
[architecture document](../docs/architecture/software-architecture.md).

## Build

- Run Gradle through the wrapper: `./backend/gradlew -p backend <task>`, or
  through `make`. `check` runs ktlint, detekt and the tests.
- Every version is in `gradle/libs.versions.toml`. A module's build file
  names catalog entries, never a version.
- Each module applies 1 convention plugin from `build-logic/`: by layer
  `solarlayout.domain`, `.application`, `.adapter` or `.adapter-web`;
  `solarlayout.kotlin` for `shared-kernel` and `test-support`;
  `solarlayout.spring-boot-application` for `bootstrap`. Build settings
  shared by modules go into a convention plugin, not into a module's build
  file. `DEVELOPMENT.md` lists what each gives.
- The build runs with the configuration cache. Code in a build file must not
  read the `Project` at execution time.

## Code

- A context's `domain` and `application` code follows its model in
  `docs/domain/<context>/`, and its names follow that context's
  `glossary.md`. Change the model first
  ([Model a domain](../docs/how-to/model-a-domain.md#change-an-agreed-model)).
  [Hexagonal architecture](../docs/learn/hexagonal-architecture.md#from-model-to-code)
  maps each part of a model to its module.
- Base package `com.rensaar.solarlayout`. A context's modules use
  `com.rensaar.solarlayout.<context>.<layer>`.
- Layers and their dependencies follow the architecture's dependency rules
  table. `domain` depends on nothing but the shared kernel, the Kotlin
  standard library and JTS.
- `bootstrap` holds only wiring and configuration. Nothing depends on it.
  Use cases are plain classes; each context's `@Configuration` in
  `bootstrap` makes them beans (ADR 023).
- A new context starts with `make new-context NAME=<name>`, which registers
  its modules and contract; then follow
  [Add a context](../docs/how-to/add-a-context.md). The architecture tests in
  `bootstrap` cover it from the start.
- A problem's detail is written for the developer whose request
  failed: what happened, then what to send instead
  ([Add a string](../docs/how-to/add-a-string.md), step 1).
- Every error is a problem from a catalog code (ADR 025). Never put an
  exception's message in a response.
- Never edit a Flyway migration that is on `main`; add a new one.
- Configuration comes from environment variables, named in
  `application.yaml`. Locally the Makefile exports them from `.env`.
- Compiler warnings are errors. ktlint (`ktlint_official`) and detekt run with
  no baseline file. Fix a finding; never suppress it to get green. If a rule
  is wrong for this code base, change it in `solarlayout.quality` with an ADR.

## Tests

- JUnit 6 with Kotest assertions. Domain and application tests run without
  Spring.
- Adapter and application-start tests run against the Compose PostGIS image
  through `PostgisTestDatabase` (`test-support`). Keep its image tag in step
  with `compose.yaml`.
- Each `adapter-web` test checks its exchange with
  `ApiContract("<context>").matches()`.
- A test proves a rule a user or the business would care about. No tests of
  getters, data classes, mappers without logic or framework behaviour.
