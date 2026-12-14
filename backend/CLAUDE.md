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
- Each module applies 1 convention plugin from `build-logic/`
  (`solarlayout.kotlin`, or `solarlayout.spring-boot-application` for
  `bootstrap`). Build settings shared by modules go into a convention plugin,
  not into a module's build file.
- The build runs with the configuration cache. Code in a build file must not
  read the `Project` at execution time.

## Code

- Base package `com.rensaar.solarlayout`. A context's modules use
  `com.rensaar.solarlayout.<context>.<layer>`.
- Layers and their dependencies follow the architecture's dependency rules
  table. `domain` depends on nothing but the shared kernel, the Kotlin
  standard library and JTS.
- `bootstrap` holds only wiring and configuration. Nothing depends on it.
- Configuration comes from environment variables, named in
  `application.yaml`. Locally the Makefile exports them from `.env`.
- Compiler warnings are errors. ktlint (`ktlint_official`) and detekt run with
  no baseline file. Fix a finding; never suppress it to get green. If a rule
  is wrong for this code base, change it in `solarlayout.quality` with an ADR.

## Tests

- JUnit 6 with Kotest assertions. Domain and application tests run without
  Spring.
- Adapter and application-start tests run against the Compose PostGIS image
  through Testcontainers and `@ServiceConnection`. Keep the image tag in step
  with `compose.yaml`.
- A test proves a rule a user or the business would care about. No tests of
  getters, data classes, mappers without logic or framework behaviour.
