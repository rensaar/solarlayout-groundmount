// The deployable application: Spring Boot wiring and configuration. Every
// context module joins here; nothing depends on this module.
plugins {
    id("solarlayout.spring-boot-application")
}

dependencies {
    implementation(project(":web-support"))
    implementation(project(":system-application"))
    runtimeOnly(project(":system-adapter-web"))
    runtimeOnly(project(":system-adapter-runtime"))

    implementation(libs.spring.boot.starter.webmvc)
    implementation(libs.spring.boot.starter.actuator)
    implementation(libs.spring.boot.starter.data.jpa)
    implementation(libs.spring.boot.starter.flyway)
    runtimeOnly(libs.flyway.postgresql)
    runtimeOnly(libs.postgresql)
    // Trace and span IDs in every log line (architecture, "Observability").
    // Trace and span IDs in every log line. Exporting traces (OTLP) comes with
    // the observability stack in phase 9; until then nothing leaves the process.
    implementation(libs.spring.boot.tracing.otel)
    implementation(libs.micrometer.tracing.otel)

    testImplementation(project(":test-support"))
    testImplementation(libs.spring.boot.starter.webmvc.test)
    testImplementation(platform(libs.spring.modulith.bom))
    testImplementation(libs.spring.modulith.core)
    testImplementation(libs.konsist)
    testImplementation(libs.archunit)
}

// META-INF/build-info.properties: the version and git commit that
// GET /v1/build-info reports. No build time, so the jar stays reproducible
// and the task stays cacheable.
val gitCommit =
    providers
        .exec { commandLine("git", "rev-parse", "HEAD") }
        .standardOutput.asText
        .map { it.trim() }

springBoot {
    buildInfo {
        excludes = setOf("time")
        properties {
            additional = mapOf("commit" to gitCommit)
        }
    }
}

tasks.withType<Test>().configureEach {
    systemProperty("project.version", project.version.toString())
    systemProperty("git.commit", gitCommit.get())
}
