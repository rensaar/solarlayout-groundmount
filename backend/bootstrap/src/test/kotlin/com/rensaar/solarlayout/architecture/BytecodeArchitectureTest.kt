package com.rensaar.solarlayout.architecture

import com.rensaar.solarlayout.SolarLayoutApplication
import com.tngtech.archunit.core.importer.ClassFileImporter
import com.tngtech.archunit.core.importer.ImportOption
import com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes
import com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses
import com.tngtech.archunit.library.dependencies.SlicesRuleDefinition.slices
import org.junit.jupiter.api.Test
import org.springframework.modulith.core.ApplicationModules

/**
 * The guardrails on compiled classes, which see what source imports can hide:
 * fully qualified names, inlined code and dependencies through other modules.
 * Spring Modulith checks that contexts form no cycles and use only each
 * other's published API.
 */
class BytecodeArchitectureTest {
    private val platform =
        ClassFileImporter()
            .withImportOption(ImportOption.DoNotIncludeTests())
            .importPackages("com.rensaar.solarlayout")

    @Test
    fun `domain classes depend only on the JDK, Kotlin, JTS, the shared kernel and their own domain`() {
        classes()
            .that()
            .resideInAPackage("..domain..")
            .or()
            .resideInAPackage("com.rensaar.solarlayout.sharedkernel..")
            .should()
            .onlyDependOnClassesThat()
            .resideInAnyPackage(
                "java..",
                "kotlin..",
                "org.jetbrains.annotations..",
                "org.locationtech.jts..",
                "com.rensaar.solarlayout.sharedkernel..",
                "..domain..",
            ).check(platform)
    }

    @Test
    fun `nothing in a context depends on its adapters except bootstrap wiring`() {
        noClasses()
            .that()
            .resideInAnyPackage("..domain..", "..application..")
            .should()
            .dependOnClassesThat()
            .resideInAPackage("..adapter..")
            .check(platform)
    }

    @Test
    fun `contexts form no dependency cycle`() {
        slices()
            .matching("com.rensaar.solarlayout.(*)..")
            .should()
            .beFreeOfCycles()
            .check(platform)
    }

    @Test
    fun `the application modules keep Spring Modulith's rules`() {
        ApplicationModules.of(SolarLayoutApplication::class.java).verify()
    }
}
