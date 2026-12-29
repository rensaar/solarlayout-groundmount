// The deployable application: Spring Boot wiring and configuration. Every
// context module joins here; nothing depends on this module.
plugins {
    id("solarlayout.spring-boot-application")
}

// The API explorer at /docs/index.html, for make dev only (DEVELOPMENT.md,
// "API explorer"): Swagger UI over the contracts as written, with the list of
// contracts generated, so a new context's contract appears without changes.
val contractsDirectory = layout.settingsDirectory.dir("../contracts")
val apiExplorerResources = layout.buildDirectory.dir("api-explorer")
val copyContractsForApiExplorer by tasks.registering(Sync::class) {
    from(contractsDirectory) {
        include("*.yaml")
        into("static/contracts")
    }
    from("src/api-explorer")
    into(apiExplorerResources)
    // The explorer's list of contracts: every copied contract but shared.yaml,
    // which holds only components the others refer to.
    doLast {
        val contracts = destinationDir.resolve("static/contracts")
        val list =
            contracts
                .listFiles { file -> file.extension == "yaml" && file.name != "shared.yaml" }
                .orEmpty()
                .map { it.nameWithoutExtension }
                .sorted()
                .joinToString(",") { """{"name":"$it","url":"/contracts/$it.yaml"}""" }
        contracts.resolve("index.json").writeText("[$list]\n")
    }
}

dependencies {
    implementation(project(":web-support"))
    implementation(project(":application-support"))
    runtimeOnly(project(":storage-support"))
    implementation(project(":system-application"))
    runtimeOnly(project(":system-adapter-web"))
    runtimeOnly(project(":system-adapter-runtime"))
    implementation(project(":tenancy-application"))
    runtimeOnly(project(":tenancy-adapter-web"))
    runtimeOnly(project(":tenancy-adapter-persistence"))
    implementation(project(":project-application"))
    runtimeOnly(project(":project-adapter-web"))
    runtimeOnly(project(":project-adapter-persistence"))
    implementation(project(":equipment-catalog-application"))
    runtimeOnly(project(":equipment-catalog-adapter-web"))
    runtimeOnly(project(":equipment-catalog-adapter-persistence"))
    runtimeOnly(project(":equipment-catalog-adapter-pvsyst"))
    implementation(project(":site-application"))
    runtimeOnly(project(":site-adapter-web"))
    runtimeOnly(project(":site-adapter-persistence"))
    runtimeOnly(project(":site-adapter-kml"))
    runtimeOnly(project(":site-adapter-timezone"))
    runtimeOnly(project(":identity-access-adapter-web"))
    runtimeOnly(project(":identity-access-adapter-clerk"))
    runtimeOnly(project(":audit-adapter-persistence"))

    implementation(libs.spring.boot.starter.webmvc)
    implementation(libs.spring.boot.starter.actuator)
    implementation(libs.spring.boot.starter.data.jpa)
    implementation(libs.spring.boot.starter.flyway)
    runtimeOnly(libs.flyway.postgresql)
    runtimeOnly(libs.postgresql)
    // Trace and span IDs in every log line. Exporting traces (OTLP) comes with
    // the observability stack in phase 9; until then nothing leaves the process.
    implementation(libs.spring.boot.tracing.otel)
    implementation(libs.micrometer.tracing.otel)

    // The API explorer, for make dev only: developmentOnly reaches bootRun
    // and never the jar.
    developmentOnly(libs.swagger.ui)
    developmentOnly(libs.webjars.locator)
    developmentOnly(files(apiExplorerResources).builtBy(copyContractsForApiExplorer))

    testImplementation(project(":test-support"))
    testImplementation(libs.spring.boot.starter.webmvc.test)
    testImplementation(libs.spring.boot.starter.security.test)
    // The token claims the end-to-end tests send, mapped as in production.
    testImplementation(project(":identity-access-adapter-web"))
    testImplementation(libs.spring.boot.starter.security.oauth2.resource.server)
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

// 1 name for the container image to copy (Dockerfile).
tasks.bootJar {
    archiveFileName = "solarlayout.jar"
}

tasks.withType<Test>().configureEach {
    // The whole application, with the time zone boundaries (220 MB) and every
    // test's context in 1 process: more than Gradle's default of 512 MB.
    maxHeapSize = "1g"
    systemProperty("project.version", project.version.toString())
    systemProperty("git.commit", gitCommit.get())
    // The equipment test uploads recorded PVsyst files to a SeaweedFS container.
    systemProperty("seaweedfs.image", "chrislusf/seaweedfs:${libs.versions.seaweedfs.get()}")
    systemProperty(
        "fixtures.dir",
        layout.settingsDirectory
            .dir("../fixtures/public")
            .asFile.path,
    )
}
