package com.rensaar.solarlayout.identityaccess.adapter.web

import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.TenantScope
import com.rensaar.solarlayout.tenancy.application.CallerClaims
import com.rensaar.solarlayout.web.CurrentActor
import com.rensaar.solarlayout.web.LogContext
import com.rensaar.solarlayout.web.ProblemWriter
import jakarta.servlet.FilterChain
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.slf4j.LoggerFactory
import org.springframework.http.HttpStatus
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken
import org.springframework.web.filter.OncePerRequestFilter

/**
 * After Spring Security has verified a session token, turns it into the
 * request's [Actor] and runs the rest of the request as the actor's tenant.
 *
 * Refuses a session with no active organisation, a role the platform does
 * not know, and an impersonation token: viewing as a tenant arrives with its
 * audit entries in phase 8, and until then it is not allowed.
 */
class CallerFilter(
    private val identify: (CallerClaims) -> Actor,
    private val tenantScope: TenantScope,
    private val problems: ProblemWriter,
) : OncePerRequestFilter() {
    override fun doFilterInternal(
        request: HttpServletRequest,
        response: HttpServletResponse,
        chain: FilterChain,
    ) {
        val token = SecurityContextHolder.getContext().authentication as? JwtAuthenticationToken
        if (token == null) {
            chain.doFilter(request, response)
            return
        }
        val session = ClerkSession.of(token.token)
        val claims = session.callerClaims()
        when {
            session.impersonated -> {
                refuse(request, response, "impersonation is not supported yet")
            }

            !session.active || session.organization == null -> {
                problems.write(request, response, HttpStatus.FORBIDDEN, ORGANISATION_REQUIRED)
            }

            claims == null -> {
                refuse(request, response, "the role '${session.roleCode}' is not a platform role")
            }

            else -> {
                val actor = identify(claims)
                CurrentActor.bind(request, actor)
                LogContext.setActor(actor)
                tenantScope.runAs(actor.tenantId) { chain.doFilter(request, response) }
            }
        }
    }

    private fun refuse(
        request: HttpServletRequest,
        response: HttpServletResponse,
        reason: String,
    ) {
        log.warn("Refused a signed-in request to {}: {}", request.requestURI, reason)
        problems.write(request, response, HttpStatus.FORBIDDEN)
    }

    private companion object {
        const val ORGANISATION_REQUIRED = "organisation-required"
        val log = LoggerFactory.getLogger(CallerFilter::class.java)
    }
}
