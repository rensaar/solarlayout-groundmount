package com.rensaar.solarlayout.architecture

import com.lemonappdev.konsist.api.container.KoScope
import com.lemonappdev.konsist.api.declaration.KoFileDeclaration
import com.lemonappdev.konsist.api.ext.list.withAnnotationNamed

/**
 * The source rules of the architecture's guardrail table, as functions of a
 * Konsist scope. Each returns its violations as readable lines, so the tests
 * can run a rule on the production code (no violations) and on a planted
 * fixture (the violation found), proving the rule itself works.
 */
object ArchitectureRules {
    private const val BASE = "com.rensaar.solarlayout"
    private const val SHARED_KERNEL = "$BASE.sharedkernel"
    private const val APPLICATION_SUPPORT = "$BASE.application"

    /**
     * Entities that hold global, not tenant, data, as `Class` simple names.
     * Adding one is an architecture decision that shows in review (ADR 007,
     * ADR 028): tenants and users exist before any tenant is in scope, the
     * audit log and outbox carry the tenant as a column of their own, and the
     * global equipment catalog is read by every tenant (ADR 032). So are the
     * default setbacks, which only a migration changes.
     */
    val globalEntities: Set<String> =
        setOf(
            "TenantEntity",
            "UserAccountEntity",
            "AuditLogEntryEntity",
            "OutboxMessageEntity",
            "GlobalPvModuleEntity",
            "GlobalPvModuleRevisionEntity",
            "GlobalInverterEntity",
            "GlobalInverterRevisionEntity",
            "DefaultSetbackEntity",
            "ObstacleWordEntity",
        )

    /**
     * Use cases that run without an actor, so do not extend UseCase (ADR 026):
     * the build info is public, and IdentifyCaller is what makes the actor.
     */
    val actorlessUseCases: Set<String> = setOf("GetBuildInfo", "IdentifyCaller")

    /**
     * Files allowed to run native SQL: the 1 allowlisted read adapter. None
     * exists yet. Native SQL bypasses the Hibernate tenant filter (ADR 007).
     */
    val nativeSqlAllowlist: Set<String> = emptySet()

    private val nativeSqlMarkers =
        listOf("nativeQuery", "createNativeQuery", "NativeQuery", "org.springframework.jdbc.core", "JdbcClient")

    /** The shared kernel and every domain use only the JDK, Kotlin, JTS and the shared kernel. */
    fun domainImports(scope: KoScope): List<String> =
        scope.files
            .filter { it.packagee?.name?.let { p -> p.startsWith(SHARED_KERNEL) || ".domain" in p } == true }
            .flatMap { file ->
                val ownDomain =
                    file.packagee
                        ?.name
                        .orEmpty()
                        .substringBefore(".domain") + ".domain"
                file.imports
                    .map { it.name }
                    .filterNot { name ->
                        listOf("java.", "kotlin.", "org.locationtech.jts.", "$SHARED_KERNEL.", "$ownDomain.")
                            .any(name::startsWith)
                    }.map { "${file.path}: the domain imports $it" }
            }

    /**
     * An application layer uses its domain, the shared kernel and other
     * contexts' application APIs. Of Spring, only @Transactional (architecture,
     * "Module and code structure"); never JPA, Jackson or an adapter.
     */
    fun applicationImports(scope: KoScope): List<String> =
        scope.files
            .filter { it.packagee?.name?.contains(".application") == true }
            .flatMap { file ->
                file.imports
                    .map { it.name }
                    .filter { name ->
                        (name.startsWith("org.springframework.") && name != TRANSACTIONAL) ||
                            name.startsWith("jakarta.persistence.") ||
                            name.startsWith("tools.jackson.") ||
                            name.startsWith("com.fasterxml.jackson.") ||
                            name.contains(".adapter.")
                    }.map { "${file.path}: the application layer imports $it" }
            }

    /** An adapter never uses another context's adapters. */
    fun adapterIsolation(scope: KoScope): List<String> =
        scope.files
            .filter { it.packagee?.name?.contains(".adapter") == true }
            .flatMap { file ->
                val context = contextOf(file)
                file.imports
                    .map { it.name }
                    .filter { it.startsWith("$BASE.") && ".adapter" in it && contextOf(it) != context }
                    .map { "${file.path}: an adapter of '$context' imports $it" }
            }

    /** No native SQL outside the allowlisted read adapter. */
    fun nativeSql(scope: KoScope): List<String> =
        scope.files
            .filterNot { file -> nativeSqlAllowlist.any { file.path.endsWith(it) } }
            .flatMap { file -> nativeSqlMarkers.filter { it in file.text }.map { "${file.path}: native SQL ($it)" } }

    /**
     * A use case checks access before it runs: in a context's application
     * layer, a class with an `invoke` function extends UseCase, which owns
     * `invoke`, or is listed as actorless (ADR 026).
     */
    fun useCases(scope: KoScope): List<String> =
        scope
            .classes()
            .filter { it.packagee?.name?.let { p -> ".application" in p && p != APPLICATION_SUPPORT } == true }
            .filter { it.functions().any { f -> f.name == "invoke" } }
            .filterNot { it.name in actorlessUseCases }
            .map { "${it.path}: ${it.name} has an invoke function; extend UseCase so access is checked" }

    /** Every JPA entity has a @TenantId property, or is listed as global. */
    fun tenantEntities(scope: KoScope): List<String> =
        scope
            .classes()
            .withAnnotationNamed("Entity")
            .filterNot { it.name in globalEntities }
            .filterNot { entity -> entity.properties().any { p -> p.hasAnnotationWithName("TenantId") } }
            .map { "${it.path}: entity ${it.name} has no @TenantId and is not listed as global" }

    private const val TRANSACTIONAL = "org.springframework.transaction.annotation.Transactional"

    private fun contextOf(file: KoFileDeclaration) = contextOf(file.packagee?.name.orEmpty())

    private fun contextOf(name: String) = name.removePrefix("$BASE.").substringBefore('.')
}
