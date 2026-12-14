// Test helpers shared by the modules' tests: the PostGIS test database,
// SeaweedFS for object storage, and the check that an HTTP exchange matches
// its OpenAPI contract.
import org.springframework.boot.gradle.plugin.SpringBootPlugin

plugins {
    id("solarlayout.kotlin")
    `java-library`
}

dependencies {
    api(platform(SpringBootPlugin.BOM_COORDINATES))
    api(project(":shared-kernel"))
    api(libs.spring.boot.starter.test)
    api(libs.spring.boot.testcontainers)
    api(libs.testcontainers.postgresql)
    api(libs.openapi.request.validator)
    implementation(platform(libs.aws.sdk.bom))
    implementation(libs.aws.s3)
    compileOnly(libs.jakarta.servlet.api)
}
