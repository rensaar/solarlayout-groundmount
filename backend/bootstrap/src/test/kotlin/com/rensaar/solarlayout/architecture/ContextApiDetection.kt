package com.rensaar.solarlayout.architecture

import org.springframework.modulith.core.ApplicationModuleDetectionStrategy
import org.springframework.modulith.core.ApplicationModuleInformation
import org.springframework.modulith.core.JavaPackage
import org.springframework.modulith.core.NamedInterfaces

/**
 * How Spring Modulith sees a context: each direct sub-package of the base
 * package is a module, and its published API is its `application` package,
 * with the `domain` types that API's signatures carry. Its adapters stay
 * internal. Configured in `config/application.properties` of the test
 * resources, so the application layers need no Spring annotation (ADR 026).
 */
class ContextApiDetection : ApplicationModuleDetectionStrategy {
    private val modules = ApplicationModuleDetectionStrategy.directSubPackage()

    override fun getModuleBasePackages(basePackage: JavaPackage) = modules.getModuleBasePackages(basePackage)

    override fun detectNamedInterfaces(
        basePackage: JavaPackage,
        information: ApplicationModuleInformation,
    ): NamedInterfaces =
        NamedInterfaces
            .of(basePackage, information)
            .and(NamedInterfaces.builder(basePackage).matching(*PUBLISHED).build())

    private companion object {
        val PUBLISHED = arrayOf("application", "domain")
    }
}
