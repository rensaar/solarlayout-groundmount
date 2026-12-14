package com.rensaar.solarlayout.identityaccess.adapter.clerk

import com.clerk.backend_api.Clerk
import com.clerk.backend_api.models.operations.CreateOrganizationInvitationRequestBody
import com.rensaar.solarlayout.tenancy.application.IdentityProviderPort
import com.rensaar.solarlayout.tenancy.domain.EmailAddress
import com.rensaar.solarlayout.tenancy.domain.IdpOrganization
import com.rensaar.solarlayout.tenancy.domain.IdpOrganizationRef
import com.rensaar.solarlayout.tenancy.domain.IdpUser
import com.rensaar.solarlayout.tenancy.domain.IdpUserRef
import com.rensaar.solarlayout.tenancy.domain.Invitation
import org.springframework.boot.context.properties.ConfigurationProperties
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.stereotype.Component
import java.util.Optional

/**
 * Clerk's Backend API. [secretKey] comes from `CLERK_SECRET_KEY`, never from a
 * file (CLAUDE.md, "Secrets"); [url] changes only in tests.
 */
@ConfigurationProperties("solarlayout.clerk.backend-api")
data class ClerkBackendApiProperties(
    val secretKey: String,
    val url: String = "https://api.clerk.com/v1",
)

@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(ClerkBackendApiProperties::class)
class ClerkBackendApiConfiguration {
    @Bean
    fun clerk(properties: ClerkBackendApiProperties): Clerk =
        Clerk
            .builder()
            .serverURL(properties.url)
            .bearerAuth(properties.secretKey)
            .build()
}

/**
 * The identity provider port on Clerk's Java SDK: profiles for just-in-time
 * provisioning, and organisation invitations. Clerk's own IDs and shapes stop
 * here; the tenancy context sees only its own types.
 */
@Component
class ClerkIdentityProvider(
    private val clerk: Clerk,
) : IdentityProviderPort {
    override fun user(ref: IdpUserRef): IdpUser {
        val user =
            clerk
                .users()
                .get(ref.value)
                .user()
                .orElseThrow { missing("user", ref.value) }
        val primary =
            user.emailAddresses().firstOrNull { it.id() == user.primaryEmailAddressId() }
                ?: user.emailAddresses().firstOrNull()
                ?: throw missing("email address of user", ref.value)
        val name =
            listOfNotNull(user.firstName().orElse(null), user.lastName().orElse(null))
                .joinToString(" ")
                .trim()
                .ifEmpty { null }
        return IdpUser(ref, EmailAddress(primary.emailAddress()), name)
    }

    override fun organization(ref: IdpOrganizationRef): IdpOrganization {
        val organization =
            clerk
                .organizations()
                .get(ref.value)
                .organization()
                .orElseThrow { missing("org", ref.value) }
        return IdpOrganization(ref, organization.name())
    }

    override fun invite(
        organization: IdpOrganizationRef,
        invitation: Invitation,
        inviter: IdpUserRef,
    ) {
        clerk.organizationInvitations().create(
            organization.value,
            Optional.of(
                CreateOrganizationInvitationRequestBody
                    .builder()
                    .emailAddress(invitation.email.value)
                    .role("org:${invitation.role.code}")
                    .inviterUserId(inviter.value)
                    .build(),
            ),
            Optional.empty(),
        )
    }

    private fun missing(
        what: String,
        id: String,
    ) = IllegalStateException("Clerk returned no $what for $id")
}
