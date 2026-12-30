// Tests in every module: JUnit 5 with Kotest assertions (architecture,
// "Testing strategy").
import org.gradle.accessors.dm.LibrariesForLibs

plugins {
    java
}

val libs = the<LibrariesForLibs>()

dependencies {
    testImplementation(platform(libs.junit.bom))
    testImplementation(libs.junit.jupiter)
    testImplementation(libs.kotest.assertions)
    testRuntimeOnly(libs.junit.platform.launcher)
}

// Tests of speed and size, by hand on the local machine: `make growth` (ADR 062).
val stressTest by tasks.registering(Test::class) {
    description = "Runs the tests with the tag stress. Never part of check."
    group = LifecycleBasePlugin.VERIFICATION_GROUP
    testClassesDirs = sourceSets.test.get().output.classesDirs
    classpath = sourceSets.test.get().runtimeClasspath
    useJUnitPlatform { includeTags("stress") }
    // Most modules have none.
    failOnNoDiscoveredTests = false
    doNotTrackState("It measures this machine now, so an earlier result says nothing")
}

tasks.test {
    useJUnitPlatform { excludeTags("stress") }
}

tasks.withType<Test>().configureEach {
    // A test JUnit cannot run, such as a @Test method that returns a value,
    // fails the build instead of being skipped with a warning.
    systemProperty("junit.platform.discovery.issue.severity.critical", "WARNING")
    testLogging {
        events("failed")
        exceptionFormat = org.gradle.api.tasks.testing.logging.TestExceptionFormat.FULL
    }
}
