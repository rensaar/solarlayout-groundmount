package com.rensaar.solarlayout.architecture

import com.lemonappdev.konsist.api.Konsist
import com.lemonappdev.konsist.api.container.KoScope
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.collections.shouldContainAll
import io.kotest.matchers.collections.shouldHaveSize
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.EnumSource
import java.io.File

/**
 * The source guardrails (architecture, "Guardrails and CI"). Each rule must
 * find nothing in the production code of every module, and must find the
 * violation planted in its fixture under src/test/resources.
 */
class KonsistArchitectureTest {
    enum class Rule(
        val fixture: String,
        val check: (KoScope) -> List<String>,
    ) {
        DOMAIN_IMPORTS("domain-imports", ArchitectureRules::domainImports),
        APPLICATION_IMPORTS("application-imports", ArchitectureRules::applicationImports),
        ADAPTER_ISOLATION("adapter-isolation", ArchitectureRules::adapterIsolation),
        NATIVE_SQL("native-sql", ArchitectureRules::nativeSql),
        TENANT_ENTITIES("tenant-entities", ArchitectureRules::tenantEntities),
    }

    @Test
    fun `the rules see the source of every module, not only this one`() {
        val packages = production.files.mapNotNull { it.packagee?.name }.toSet()

        packages.shouldContainAll(
            "com.rensaar.solarlayout.sharedkernel",
            "com.rensaar.solarlayout.system.domain",
            "com.rensaar.solarlayout.system.application",
            "com.rensaar.solarlayout.system.adapter.web",
            "com.rensaar.solarlayout.web",
        )
    }

    @ParameterizedTest
    @EnumSource(Rule::class)
    fun `the production code keeps the rule`(rule: Rule) {
        rule.check(production).shouldBeEmpty()
    }

    @ParameterizedTest
    @EnumSource(Rule::class)
    fun `the rule finds a planted violation`(rule: Rule) {
        val fixture = File(checkNotNull(javaClass.getResource("/architecture-fixtures/${rule.fixture}")).toURI())

        rule.check(Konsist.scopeFromExternalDirectory(fixture.path)).shouldHaveSize(1)
    }

    private companion object {
        val production: KoScope = Konsist.scopeFromProduction()
    }
}
