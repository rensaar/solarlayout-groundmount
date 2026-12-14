// Code style and static analysis as hard gates: ktlint and detekt, each with
// no baseline file. Both run in `gradle check`, so in `make verify`.
import org.gradle.accessors.dm.LibrariesForLibs

plugins {
    id("org.jlleitschuh.gradle.ktlint")
    id("io.gitlab.arturbosch.detekt")
}

val ktlintVersion = the<LibrariesForLibs>().versions.ktlint.asProvider().get()

ktlint {
    version = ktlintVersion
}

detekt {
    // detekt's own defaults, unchanged: the rules a later ADR may tune.
    buildUponDefaultConfig = true
    parallel = true
}

// detekt 1.23 is built with Kotlin 2.0; it runs on its own classpath, which
// must keep that Kotlin version rather than the build's.
configurations.matching { it.name == "detekt" }.configureEach {
    resolutionStrategy.eachDependency {
        if (requested.group == "org.jetbrains.kotlin") {
            useVersion(io.gitlab.arturbosch.detekt.getSupportedKotlinVersion())
        }
    }
}

// detekt 1.23 knows JVM targets up to 22 and rejects the build's 25. The plain
// `detekt` task analyses source without type resolution, so this setting only
// configures its parser; the compiled code still targets Java 25. Remove when
// detekt 2.0 is stable (DEVELOPMENT.md, "Versions").
tasks.withType<io.gitlab.arturbosch.detekt.Detekt>().configureEach {
    jvmTarget = "22"
}
