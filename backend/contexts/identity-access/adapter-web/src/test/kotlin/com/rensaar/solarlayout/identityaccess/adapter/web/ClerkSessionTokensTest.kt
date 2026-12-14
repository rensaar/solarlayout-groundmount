package com.rensaar.solarlayout.identityaccess.adapter.web

import com.nimbusds.jose.JWSAlgorithm
import com.nimbusds.jose.JWSHeader
import com.nimbusds.jose.crypto.RSASSASigner
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator
import com.nimbusds.jwt.JWTClaimsSet
import com.nimbusds.jwt.SignedJWT
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import org.springframework.security.oauth2.jwt.JwtValidationException
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder
import java.time.Instant
import java.util.Date

/** The checks on a Clerk session token after its signature (ADR 027), on real signed tokens. */
class ClerkSessionTokensTest {
    private val key = RSAKeyGenerator(KEY_SIZE).keyID("test").generate()
    private val properties = ClerkSessionProperties(ISSUER, listOf(WEB_APP))
    private val decoder =
        NimbusJwtDecoder.withPublicKey(key.toRSAPublicKey()).build().apply {
            setJwtValidator(ClerkSessionTokens.validator(properties))
        }

    @Test
    fun `a token from the instance, for the web app, within its lifetime is accepted`() {
        decoder.decode(token()).subject shouldBe "user_2asha"
    }

    @Test
    fun `a token from another Clerk instance is refused`() {
        shouldThrow<JwtValidationException> { decoder.decode(token { issuer("https://other.clerk.accounts.dev") }) }
    }

    @Test
    fun `a token minted for another origin is refused`() {
        shouldThrow<JwtValidationException> { decoder.decode(token { claim("azp", "https://evil.example") }) }
    }

    @Test
    fun `a token that names no authorized party is refused`() {
        shouldThrow<JwtValidationException> { decoder.decode(token { claim("azp", null) }) }
    }

    @Test
    fun `a token for something other than a Clerk user is refused`() {
        shouldThrow<JwtValidationException> { decoder.decode(token { subject("client_2partner") }) }
    }

    @Test
    fun `an expired token is refused once the clock allowance has passed`() {
        val expired = Instant.now().minus(ClerkSessionTokens.CLOCK_SKEW).minusSeconds(1)
        val issued = Date.from(expired.minusSeconds(LIFETIME))

        shouldThrow<JwtValidationException> {
            decoder.decode(token { issueTime(issued).notBeforeTime(issued).expirationTime(Date.from(expired)) })
        }
    }

    @Test
    fun `a token that is not valid yet is refused`() {
        shouldThrow<JwtValidationException> {
            decoder.decode(token { notBeforeTime(Date.from(Instant.now().plusSeconds(LIFETIME))) })
        }
    }

    private fun token(change: JWTClaimsSet.Builder.() -> Unit = {}): String {
        val now = Instant.now()
        val claims =
            JWTClaimsSet
                .Builder()
                .issuer(ISSUER)
                .subject("user_2asha")
                .claim("azp", WEB_APP)
                .issueTime(Date.from(now))
                .notBeforeTime(Date.from(now.minusSeconds(1)))
                .expirationTime(Date.from(now.plusSeconds(LIFETIME)))
                .apply(change)
                .build()
        return SignedJWT(JWSHeader.Builder(JWSAlgorithm.RS256).keyID(key.keyID).build(), claims)
            .apply { sign(RSASSASigner(key)) }
            .serialize()
    }

    private companion object {
        const val ISSUER = "https://close-lion-801.clerk.accounts.dev"
        const val WEB_APP = "http://localhost:3000"
        const val KEY_SIZE = 2048
        const val LIFETIME = 60L
    }
}
