pluginManagement {
    includeBuild("build-logic")
}

plugins {
    // Downloads the JDK the toolchain asks for (Java 25) on the first build.
    id("org.gradle.toolchains.foojay-resolver-convention") version "1.0.0"
}

dependencyResolutionManagement {
    repositoriesMode = RepositoriesMode.FAIL_ON_PROJECT_REPOS
    repositories {
        mavenCentral()
    }
}

rootProject.name = "solarlayout-groundmount"

include("shared-kernel")
include("application-support")
include("persistence-support")
include("web-support")
include("storage-support")
include("test-support")
include("bootstrap")

// A bounded context: 1 Gradle project per layer in contexts/<name>/<layer>,
// named <name>-<layer> so that jar names stay unique in the deployable.
fun context(
    name: String,
    vararg layers: String,
) {
    for (layer in layers) {
        include(":$name-$layer")
        project(":$name-$layer").projectDir = file("contexts/$name/$layer")
    }
}

context("system", "domain", "application", "adapter-web", "adapter-runtime")
context("tenancy", "domain", "application", "adapter-web", "adapter-persistence")
context("identity-access", "adapter-web", "adapter-clerk")
context("audit", "adapter-persistence")
context("project", "domain", "application", "adapter-web", "adapter-persistence")
context("equipment-catalog", "domain", "application", "adapter-web", "adapter-persistence", "adapter-pvsyst")
context("site", "domain", "application", "adapter-web", "adapter-persistence", "adapter-kml", "adapter-timezone")
