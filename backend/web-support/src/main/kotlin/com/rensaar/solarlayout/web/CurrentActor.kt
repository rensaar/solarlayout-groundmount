package com.rensaar.solarlayout.web

import com.rensaar.solarlayout.application.Actor
import jakarta.servlet.http.HttpServletRequest
import org.springframework.web.context.request.RequestAttributes
import org.springframework.web.context.request.RequestContextHolder

/**
 * The actor of the current request. The identity-access security filter sets
 * it after it verifies the session token; controllers read it here and pass
 * it to their use cases (ADR 026).
 */
object CurrentActor {
    private val ATTRIBUTE: String = Actor::class.java.name

    /** Binds [actor] to [request]. */
    fun bind(
        request: HttpServletRequest,
        actor: Actor,
    ) = request.setAttribute(ATTRIBUTE, actor)

    /** The actor bound to [request], or null for a request that is not signed in. */
    fun find(request: HttpServletRequest): Actor? = request.getAttribute(ATTRIBUTE) as Actor?

    /**
     * The actor of the request on this thread. Fails when there is none: a
     * controller that needs an actor is behind authentication, so a missing
     * one is a programming error, answered as a 500.
     */
    fun get(): Actor =
        checkNotNull(
            RequestContextHolder.currentRequestAttributes().getAttribute(ATTRIBUTE, RequestAttributes.SCOPE_REQUEST),
        ) { "No actor is bound to this request" } as Actor
}
