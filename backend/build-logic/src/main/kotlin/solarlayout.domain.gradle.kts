// A context's domain layer: plain Kotlin on the shared kernel. No Spring, JPA
// or Jackson; the architecture tests check the imports as well.
plugins {
    id("solarlayout.kotlin")
    `java-library`
}

dependencies {
    api(project(":shared-kernel"))
}
