package com.rensaar.solarlayout.persistence

import com.rensaar.solarlayout.application.TenantScope
import com.rensaar.solarlayout.sharedkernel.TenantId
import org.hibernate.cfg.MultiTenancySettings
import org.hibernate.context.spi.CurrentTenantIdentifierResolver
import org.springframework.boot.hibernate.autoconfigure.HibernatePropertiesCustomizer
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.stereotype.Component
import java.util.UUID

/**
 * The tenant of the work on this thread, which Hibernate reads when it opens
 * a session and applies to every `@TenantId` entity: it filters each query
 * and sets the tenant on each insert (ADR 007).
 *
 * With no tenant set it answers the nil UUID, which no tenant has: a query
 * finds nothing and an insert fails its foreign key. Isolation is closed by
 * default (ADR 028).
 */
@Component
class CurrentTenant :
    CurrentTenantIdentifierResolver<UUID>,
    TenantScope {
    private val current = ThreadLocal<TenantId?>()

    override fun <T> runAs(
        tenantId: TenantId,
        block: () -> T,
    ): T {
        val previous = current.get()
        current.set(tenantId)
        try {
            return block()
        } finally {
            if (previous == null) current.remove() else current.set(previous)
        }
    }

    override fun resolveCurrentTenantIdentifier(): UUID = current.get()?.uuid ?: NONE

    // A session opened for 1 tenant fails if used while another is current.
    override fun validateExistingCurrentSessions(): Boolean = true

    private companion object {
        val NONE = UUID(0, 0)
    }
}

/** Gives Hibernate the current tenant. */
@Configuration(proxyBeanMethods = false)
class TenantFilterConfiguration {
    @Bean
    fun tenantIdentifierResolver(currentTenant: CurrentTenant) =
        HibernatePropertiesCustomizer { properties ->
            properties[MultiTenancySettings.MULTI_TENANT_IDENTIFIER_RESOLVER] = currentTenant
        }
}
