// A context's adapter: Spring beans that connect its application layer to the
// outside, such as HTTP, the database or build metadata.
import org.springframework.boot.gradle.plugin.SpringBootPlugin

plugins {
    id("solarlayout.kotlin")
    `java-library`
    id("org.jetbrains.kotlin.plugin.spring")
}

dependencies {
    implementation(platform(SpringBootPlugin.BOM_COORDINATES))
    testImplementation(platform(SpringBootPlugin.BOM_COORDINATES))
}
