// Every Kotlin module: the Java toolchain, strict compiler settings, and the
// test and quality conventions.
import org.gradle.accessors.dm.LibrariesForLibs
import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("org.jetbrains.kotlin.jvm")
    id("solarlayout.testing")
    id("solarlayout.quality")
}

val libs = the<LibrariesForLibs>()

kotlin {
    jvmToolchain(libs.versions.java.get().toInt())
    compilerOptions {
        jvmTarget = JvmTarget.fromTarget(libs.versions.java.get())
        allWarningsAsErrors = true
        // Nullability annotations in Java libraries (Spring) are binding.
        freeCompilerArgs.addAll("-Xjsr305=strict")
    }
}
