package com.rensaar.solarlayout

import com.rensaar.solarlayout.identityaccess.adapter.web.ClerkAuthorities
import com.rensaar.solarlayout.tenancy.application.IdentityProviderPort
import com.rensaar.solarlayout.tenancy.domain.EmailAddress
import com.rensaar.solarlayout.tenancy.domain.IdpOrganization
import com.rensaar.solarlayout.tenancy.domain.IdpOrganizationRef
import com.rensaar.solarlayout.tenancy.domain.IdpUser
import com.rensaar.solarlayout.tenancy.domain.IdpUserRef
import com.rensaar.solarlayout.tenancy.domain.Invitation
import org.springframework.boot.test.context.TestConfiguration
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Primary
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import java.util.UUID

/**
 * A caller of the API as Clerk would present them, for tests through every
 * layer: [token] stands in for a verified session token.
 */
data class Caller(
    val user: IdpUserRef,
    val organization: IdpOrganizationRef,
    val role: String,
    val staff: Boolean = false,
) {
    val organizationName get() = organizationNameOf(organization)

    fun token() =
        jwt()
            .jwt {
                it
                    .subject(user.value)
                    .claim("sts", "active")
                    .claim("o", mapOf("id" to organization.value, "rol" to role))
                if (staff) it.claim("platformRole", "staff_admin")
            }.authorities(ClerkAuthorities())

    /** Another person in the same organisation. */
    fun colleague(role: String) = Caller(newUserRef(), organization, role)

    companion object {
        /** A new person in a new organisation. Unique per run: the test database is reused between runs. */
        fun new(
            role: String,
            staff: Boolean = false,
        ) = Caller(newUserRef(), IdpOrganizationRef("org_${unique()}"), role, staff)

        fun newUserRef() = IdpUserRef("user_${unique()}")

        fun organizationNameOf(ref: IdpOrganizationRef) = "Organisation ${ref.value.takeLast(NAME_SUFFIX)}"

        private fun unique() = UUID.randomUUID().toString().replace("-", "")

        private const val NAME_SUFFIX = 6
    }
}

/** Clerk's profiles, made up from the refs. */
@TestConfiguration
class FakeClerk {
    @Bean
    @Primary
    fun fakeIdentityProvider() =
        object : IdentityProviderPort {
            override fun user(ref: IdpUserRef) =
                IdpUser(ref, EmailAddress("${ref.value.lowercase()}@example.com"), "Asha Rao")

            override fun organization(ref: IdpOrganizationRef) = IdpOrganization(ref, Caller.organizationNameOf(ref))

            override fun invite(
                organization: IdpOrganizationRef,
                invitation: Invitation,
                inviter: IdpUserRef,
            ) = error("Invitations are off")
        }
}
