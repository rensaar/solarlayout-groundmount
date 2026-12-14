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

include("bootstrap")
