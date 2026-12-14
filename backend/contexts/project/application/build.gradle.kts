// The project context's use cases and the port of its repository (ADR 030).
plugins {
    id("solarlayout.application")
}

dependencies {
    api(project(":project-domain"))
    api(project(":application-support"))
    testImplementation(testFixtures(project(":application-support")))
}
