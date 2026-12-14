// A context's persistence adapter: JPA entities and Spring Data repositories
// that implement its repository ports, and the context's Flyway scripts in
// src/main/resources/db/migration (ADR 005, ADR 006).
import org.gradle.accessors.dm.LibrariesForLibs

plugins {
    id("solarlayout.adapter")
    id("solarlayout.jpa")
}

val libs = the<LibrariesForLibs>()

dependencies {
    implementation(project(":persistence-support"))
    implementation(libs.spring.boot.starter.data.jpa)
    testImplementation(project(":test-support"))
    testImplementation(libs.spring.boot.starter.data.jpa.test)
    testImplementation(libs.spring.boot.starter.flyway)
    testRuntimeOnly(libs.flyway.postgresql)
    testRuntimeOnly(libs.postgresql)
}
