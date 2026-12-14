// A context's domain layer: plain Kotlin on the shared kernel. No Spring, JPA
// or Jackson; the architecture tests check the imports as well.
plugins {
    id("solarlayout.kotlin")
    `java-library`
    // Test data builders per aggregate (architecture, "Testing strategy"),
    // shared with the application layer's tests.
    `java-test-fixtures`
}

dependencies {
    api(project(":shared-kernel"))
}
