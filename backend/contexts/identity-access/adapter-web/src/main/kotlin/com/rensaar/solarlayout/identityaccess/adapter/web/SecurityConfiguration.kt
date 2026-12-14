package com.rensaar.solarlayout.identityaccess.adapter.web

import com.rensaar.solarlayout.application.TenantScope
import com.rensaar.solarlayout.tenancy.application.IdentifyCaller
import com.rensaar.solarlayout.web.ProblemCatalog
import com.rensaar.solarlayout.web.ProblemWriter
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.http.HttpStatus
import org.springframework.security.config.annotation.web.builders.HttpSecurity
import org.springframework.security.config.http.SessionCreationPolicy
import org.springframework.security.oauth2.jwt.JwtDecoder
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter
import org.springframework.security.oauth2.server.resource.web.BearerTokenAuthenticationEntryPoint
import org.springframework.security.web.SecurityFilterChain
import org.springframework.security.web.access.intercept.AuthorizationFilter

/**
 * The API's security (ADR 026, ADR 027). Spring Security verifies the Clerk
 * session token, refuses a request without one, and keeps the admin API,
 * under /v1/admin, to staff. Then [CallerFilter] gives the request its actor and tenant, and
 * each use case checks its own permission.
 */
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(ClerkSessionProperties::class)
class SecurityConfiguration {
    @Bean
    fun clerkJwtDecoder(properties: ClerkSessionProperties): JwtDecoder =
        NimbusJwtDecoder.withJwkSetUri(properties.jwkSetUri).build().apply {
            setJwtValidator(ClerkSessionTokens.validator(properties))
        }

    @Bean
    fun identityAccessProblems() = ProblemCatalog("messages/identity-access-problems")

    @Bean
    fun apiSecurity(
        http: HttpSecurity,
        identifyCaller: IdentifyCaller,
        tenantScope: TenantScope,
        problems: ProblemWriter,
    ): SecurityFilterChain =
        securityFilterChain(http, CallerFilter(identifyCaller::invoke, tenantScope, problems), problems)

    companion object {
        /** The filter chain, with the caller filter given, so tests can run it with a fake one. */
        fun securityFilterChain(
            http: HttpSecurity,
            callerFilter: CallerFilter,
            problems: ProblemWriter,
        ): SecurityFilterChain {
            val bearer = BearerTokenAuthenticationEntryPoint()
            http
                .csrf { it.disable() } // A bearer token, never a cookie, authenticates the API.
                .sessionManagement { it.sessionCreationPolicy(SessionCreationPolicy.STATELESS) }
                .authorizeHttpRequests {
                    // Anyone may call these: the build, health probes, the error
                    // page and, in development, the API explorer.
                    it
                        .requestMatchers(
                            "/v1/build-info",
                            "/actuator/health",
                            "/actuator/health/**",
                            "/error",
                            "/docs/**",
                            "/contracts/**",
                        ).permitAll()
                        .requestMatchers("/v1/admin/**")
                        .hasAuthority(ClerkAuthorities.STAFF)
                        .anyRequest()
                        .authenticated()
                }.oauth2ResourceServer { server ->
                    server.jwt { it.jwtAuthenticationConverter(authenticationConverter()) }
                    server.authenticationEntryPoint { request, response, exception ->
                        bearer.commence(request, response, exception) // Sets WWW-Authenticate.
                        problems.write(request, response, HttpStatus.UNAUTHORIZED)
                    }
                    server.accessDeniedHandler { request, response, _ ->
                        problems.write(request, response, HttpStatus.FORBIDDEN)
                    }
                }.exceptionHandling { handling ->
                    handling.authenticationEntryPoint { request, response, exception ->
                        bearer.commence(request, response, exception)
                        problems.write(request, response, HttpStatus.UNAUTHORIZED)
                    }
                    handling.accessDeniedHandler { request, response, _ ->
                        problems.write(request, response, HttpStatus.FORBIDDEN)
                    }
                }.addFilterAfter(callerFilter, AuthorizationFilter::class.java)
            return http.build()
        }

        private fun authenticationConverter() =
            JwtAuthenticationConverter().apply { setJwtGrantedAuthoritiesConverter(ClerkAuthorities()) }
    }
}
