// What every context's application layer shares: the actor, the use case
// base type with its access check, and the ports for transactions, the
// tenant scope and the event log (ADR 026, ADR 028). Plain Kotlin. Its test
// fixtures are the in-memory ports every context's application tests use.
plugins {
    id("solarlayout.application")
    `java-test-fixtures`
}

dependencies {
    api(project(":shared-kernel"))
}
