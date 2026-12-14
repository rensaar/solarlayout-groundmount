package com.rensaar.solarlayout.tenancy

import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.TenantScope
import com.rensaar.solarlayout.tenancy.application.GetMe
import com.rensaar.solarlayout.tenancy.application.GetTenantForStaff
import com.rensaar.solarlayout.tenancy.application.IdentifyCaller
import com.rensaar.solarlayout.tenancy.application.IdentityProviderPort
import com.rensaar.solarlayout.tenancy.application.InviteMember
import com.rensaar.solarlayout.tenancy.application.MembershipRepository
import com.rensaar.solarlayout.tenancy.application.TenantRepository
import com.rensaar.solarlayout.tenancy.application.UserAccountRepository
import org.springframework.beans.factory.annotation.Value
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration

/** The tenancy context's use cases as beans, over its repositories (ADR 023). */
@Configuration(proxyBeanMethods = false)
class TenancyWiring(
    private val users: UserAccountRepository,
    private val tenants: TenantRepository,
    private val memberships: MembershipRepository,
    private val identityProvider: IdentityProviderPort,
    private val ports: CommonPorts,
) {
    @Bean
    fun identifyCaller(tenantScope: TenantScope) =
        IdentifyCaller(users, tenants, memberships, identityProvider, tenantScope, ports)

    @Bean
    fun getMe() = GetMe(users, tenants, ports.transactions)

    @Bean
    fun getTenantForStaff() = GetTenantForStaff(tenants, ports.transactions)

    /**
     * Inviting members exists in the model behind a switch that is off
     * (`solarlayout.features.invitations`); no endpoint calls it yet.
     */
    @Bean
    fun inviteMember(
        @Value("\${solarlayout.features.invitations}") enabled: Boolean,
    ) = InviteMember(enabled, users, tenants, identityProvider, ports)
}
