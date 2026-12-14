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

tasks.withType<Test>().configureEach {
    useJUnitPlatform()
    // A test JUnit cannot run, such as a @Test method that returns a value,
    // fails the build instead of being skipped with a warning.
    systemProperty("junit.platform.discovery.issue.severity.critical", "WARNING")
    testLogging {
        events("failed")
        exceptionFormat = org.gradle.api.tasks.testing.logging.TestExceptionFormat.FULL
    }
}
