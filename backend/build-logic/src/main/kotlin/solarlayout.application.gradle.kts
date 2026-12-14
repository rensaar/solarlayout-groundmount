// A context's application layer: use cases and ports, on its own domain. The
// module's build file names that domain. Plain Kotlin: bootstrap wires the
// use cases, so no Spring annotation is needed here (ADR 023).
plugins {
    id("solarlayout.kotlin")
    `java-library`
}
