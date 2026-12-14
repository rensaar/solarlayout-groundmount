// A context's application layer: use cases and ports, on its own domain. The
// module's build file names that domain. Plain Kotlin: bootstrap wires the
// use cases, so no Spring annotation is needed here (ADR 023). Its test
// fixtures (src/testFixtures) hold in-memory fakes of its ports, for its own
// tests and its adapters' tests.
plugins {
    id("solarlayout.kotlin")
    `java-library`
    `java-test-fixtures`
}
