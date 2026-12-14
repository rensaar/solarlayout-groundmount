package com.rensaar.solarlayout.identityaccess.adapter.web

import com.rensaar.solarlayout.sharedkernel.TenantRole
import com.rensaar.solarlayout.tenancy.application.CallerClaims
import com.rensaar.solarlayout.tenancy.domain.IdpOrganizationRef
import com.rensaar.solarlayout.tenancy.domain.IdpUserRef
import org.springframework.boot.context.properties.ConfigurationProperties
import org.springframework.core.convert.converter.Converter
import org.springframework.security.core.GrantedAuthority
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator
import org.springframework.security.oauth2.core.OAuth2Error
import org.springframework.security.oauth2.core.OAuth2ErrorCodes
import org.springframework.security.oauth2.core.OAuth2TokenValidator
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.security.oauth2.jwt.JwtIssuerValidator
import org.springframework.security.oauth2.jwt.JwtTimestampValidator
import java.time.Duration

/**
 * The Clerk instance whose session tokens the API accepts (ADR 027).
 * [issuer] is the instance's Frontend API URL; [authorizedParties] are the
 * origins of the web apps that may send its tokens.
 */
@ConfigurationProperties("solarlayout.clerk.session")
data class ClerkSessionProperties(
    val issuer: String,
    val authorizedParties: List<String>,
) {
    val jwkSetUri: String get() = issuer.trimEnd('/') + "/.well-known/jwks.json"
}

/** The checks on every session token, after its signature (ADR 027). */
object ClerkSessionTokens {
    private const val CLOCK_SKEW_SECONDS = 5L

    /** Clerk's recommended allowance for clocks that differ. */
    val CLOCK_SKEW: Duration = Duration.ofSeconds(CLOCK_SKEW_SECONDS)

    fun validator(properties: ClerkSessionProperties): OAuth2TokenValidator<Jwt> =
        DelegatingOAuth2TokenValidator(
            JwtTimestampValidator(CLOCK_SKEW),
            JwtIssuerValidator(properties.issuer),
            ClaimsValidator(properties.authorizedParties),
        )

    /** The token is for a Clerk user (`sub`) and was minted for 1 of the web apps (`azp`). */
    private class ClaimsValidator(
        private val authorizedParties: List<String>,
    ) : OAuth2TokenValidator<Jwt> {
        override fun validate(token: Jwt): OAuth2TokenValidatorResult =
            when {
                token.subject?.startsWith("user_") != true -> invalid("The token names no Clerk user.")
                token.getClaimAsString("azp") !in authorizedParties -> invalid("The token is for another origin.")
                else -> OAuth2TokenValidatorResult.success()
            }

        private fun invalid(reason: String) =
            OAuth2TokenValidatorResult.failure(OAuth2Error(OAuth2ErrorCodes.INVALID_TOKEN, reason, null))
    }
}

/**
 * What a verified Clerk session token (version 2) says about its caller:
 * `sub` is the user, `o` the active organisation with the role (`o.rol`),
 * `sts` the session status, `act` the staff user during impersonation, and
 * `platformRole` the custom claim that marks staff.
 */
data class ClerkSession(
    val user: IdpUserRef,
    val organization: IdpOrganizationRef?,
    val roleCode: String?,
    val status: String?,
    val staff: Boolean,
    val impersonated: Boolean,
) {
    /** False while Clerk still asks the user to do something, such as choose an organisation. */
    val active: Boolean get() = status == null || status == ACTIVE

    /** The claims the tenancy context needs, or null when the role is not one the platform knows. */
    fun callerClaims(): CallerClaims? {
        val role = roleCode?.let(TenantRole::ofCode)
        return if (organization != null && role != null) CallerClaims(user, organization, role, staff) else null
    }

    companion object {
        const val STAFF_ROLE = "staff_admin"
        private const val ACTIVE = "active"

        fun of(jwt: Jwt): ClerkSession {
            val organization = jwt.getClaimAsMap("o")
            return ClerkSession(
                user = IdpUserRef(checkNotNull(jwt.subject) { "The validator lets no token without sub through" }),
                organization = (organization?.get("id") as? String)?.let(::IdpOrganizationRef),
                roleCode = organization?.get("rol") as? String,
                status = jwt.getClaimAsString("sts"),
                staff = jwt.getClaimAsString("platformRole") == STAFF_ROLE,
                impersonated = jwt.hasClaim("act"),
            )
        }
    }
}

/** Staff hold 1 authority, which guards the admin API. Tenant permissions are not authorities (ADR 026). */
class ClerkAuthorities : Converter<Jwt, Collection<GrantedAuthority>> {
    override fun convert(jwt: Jwt): Collection<GrantedAuthority> =
        if (ClerkSession.of(jwt).staff) listOf(SimpleGrantedAuthority(STAFF)) else emptyList()

    companion object {
        const val STAFF = "PLATFORM_STAFF"
    }
}
