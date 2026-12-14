plugins {
    `kotlin-dsl`
}

dependencies {
    implementation(libs.kotlin.gradle.plugin)
    implementation(libs.kotlin.allopen.plugin)
    implementation(libs.kotlin.noarg.plugin)
    implementation(libs.spring.boot.gradle.plugin)
    implementation(libs.ktlint.gradle.plugin)
    implementation(libs.detekt.gradle.plugin)
    implementation(libs.openapi.generator.gradle.plugin)
}

// Lets the convention plugins read the version catalog with type-safe
// accessors (the<LibrariesForLibs>()).
dependencies {
    implementation(files(libs.javaClass.superclass.protectionDomain.codeSource.location))
}
