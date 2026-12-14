// Reads the build metadata that the Spring Boot plugin writes into the jar.
plugins {
    id("solarlayout.adapter")
}

dependencies {
    implementation(project(":system-application"))
    implementation(libs.spring.boot)
}
