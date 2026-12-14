package com.rensaar.solarlayout.identityaccess.adapter.web

import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.TenantScope
import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.UserId
import com.rensaar.solarlayout.sharedkernel.UuidV7Generator
import com.rensaar.solarlayout.tenancy.application.CallerClaims
import com.rensaar.solarlayout.web.CurrentActor
import com.rensaar.solarlayout.web.GenericProblems
import com.rensaar.solarlayout.web.ProblemCatalog
import com.rensaar.solarlayout.web.ProblemFactory
import com.rensaar.solarlayout.web.ProblemWriter
import org.hamcrest.Matchers.startsWith
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Import
import org.springframework.http.MediaType
import org.springframework.security.config.annotation.web.builders.HttpSecurity
import org.springframework.security.oauth2.jwt.BadJwtException
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.security.oauth2.jwt.JwtDecoder
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RestController

/**
 * The API's filter chain with the real token parsing and caller filter, and a
 * fake tenancy lookup: who may call what, and the problem each refusal gets.
 */
@WebMvcTest(ApiSecurityTest.Probe::class)
@Import(ApiSecurityTest.Probe::class, ProblemFactory::class, GenericProblems::class, ProblemWriter::class)
class ApiSecurityTest {
    @Autowired private lateinit var mvc: MockMvc

    @Test
    fun `a public path needs no token`() {
        mvc.get("/v1/build-info").andExpect { status { isOk() } }
    }

    @Test
    fun `a request without a token is refused with a problem and a bearer challenge`() {
        mvc.get("/v1/probe").andExpect {
            status { isUnauthorized() }
            header { string("WWW-Authenticate", startsWith("Bearer")) }
            content { contentType(MediaType.APPLICATION_PROBLEM_JSON) }
            jsonPath("$.type") { value("urn:solarlayout:problem:authentication-required") }
            jsonPath("$.instance") { value("/v1/probe") }
        }
    }

    @Test
    fun `a member's request runs with their actor, as their tenant`() {
        mvc.get("/v1/probe") { with(session()) }.andExpect {
            status { isOk() }
            jsonPath("$.tenant") { value(TENANT.toString()) }
            jsonPath("$.scope") { value(TENANT.toString()) }
            jsonPath("$.role") { value("member") }
        }
    }

    @Test
    fun `a session that has not chosen an organisation is refused`() {
        mvc.get("/v1/probe") { with(session { claim("sts", "pending").claims { it.remove("o") } }) }.andExpect {
            status { isForbidden() }
            jsonPath("$.type") { value("urn:solarlayout:problem:organisation-required") }
        }
    }

    @Test
    fun `an impersonation token is refused until viewing as a tenant is built`() {
        mvc.get("/v1/probe") { with(session { claim("act", mapOf("sub" to "user_2staff")) }) }.andExpect {
            status { isForbidden() }
            jsonPath("$.type") { value("urn:solarlayout:problem:access-denied") }
        }
    }

    @Test
    fun `a role the platform does not know is refused`() {
        mvc.get("/v1/probe") { with(session { claim("o", org("billing")) }) }.andExpect {
            status { isForbidden() }
            jsonPath("$.type") { value("urn:solarlayout:problem:access-denied") }
        }
    }

    @Test
    fun `a tenant admin who is not staff cannot reach the admin API`() {
        mvc.get("/v1/admin/probe") { with(session { claim("o", org("admin")) }) }.andExpect {
            status { isForbidden() }
            jsonPath("$.type") { value("urn:solarlayout:problem:access-denied") }
        }
    }

    @Test
    fun `staff reach the admin API`() {
        mvc.get("/v1/admin/probe") { with(session { claim("platformRole", ClerkSession.STAFF_ROLE) }) }.andExpect {
            status { isOk() }
            jsonPath("$.staff") { value(true) }
        }
    }

    private fun session(change: Jwt.Builder.() -> Unit = {}) =
        jwt()
            .jwt {
                it
                    .subject("user_2asha")
                    .claim("sts", "active")
                    .claim("o", org("member"))
                    .apply(change)
            }.authorities(ClerkAuthorities())

    private fun org(role: String) = mapOf("id" to "org_2rao", "rol" to role)

    /** Answers with the actor the caller filter bound and the tenant in scope. */
    @RestController
    class Probe(
        private val scope: RecordingTenantScope,
    ) {
        @GetMapping("/v1/probe", "/v1/admin/probe")
        fun answer(): Map<String, Any?> =
            CurrentActor.get().let {
                mapOf(
                    "tenant" to it.tenantId.toString(),
                    "scope" to scope.current?.toString(),
                    "role" to it.role.code,
                    "staff" to it.staff,
                )
            }

        @GetMapping("/v1/build-info")
        fun buildInfo() = mapOf("version" to "1.4.0")
    }

    class RecordingTenantScope : TenantScope {
        var current: TenantId? = null

        override fun <T> runAs(
            tenantId: TenantId,
            block: () -> T,
        ): T {
            current = tenantId
            try {
                return block()
            } finally {
                current = null
            }
        }
    }

    @SpringBootApplication
    class TestApplication {
        @Bean
        fun tenantScope() = RecordingTenantScope()

        /** Never called: the jwt() request post-processor puts a verified token in place. */
        @Bean
        fun jwtDecoder() = JwtDecoder { throw BadJwtException("The test decoder decodes nothing") }

        @Bean
        fun identityAccessProblems() = ProblemCatalog("messages/identity-access-problems")

        @Bean
        fun apiSecurity(
            http: HttpSecurity,
            scope: RecordingTenantScope,
            problems: ProblemWriter,
        ) = SecurityConfiguration.securityFilterChain(http, CallerFilter(::actorFor, scope, problems), problems)

        private fun actorFor(claims: CallerClaims) = Actor(TENANT, USER, claims.role, emptySet(), claims.staff)
    }

    private companion object {
        val ids = UuidV7Generator()
        val TENANT = TenantId.next(ids)
        val USER = UserId.next(ids)
    }
}
