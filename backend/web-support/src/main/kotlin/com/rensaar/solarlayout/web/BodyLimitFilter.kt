package com.rensaar.solarlayout.web

import jakarta.servlet.FilterChain
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.springframework.core.annotation.Order
import org.springframework.http.HttpStatus
import org.springframework.stereotype.Component
import org.springframework.web.filter.OncePerRequestFilter

/**
 * Refuses each request with a body over [MAX_BODY_BYTES], before it is read
 * whole, so that 1 request cannot use up the server's memory. The largest
 * body that the contract allows, a selection of 100,000 shapes, is about
 * 700 KB. An uploaded file is not a body here: it goes straight to storage
 * (ADR 033), and has its own limit.
 */
@Component
@Order(BodyLimitFilter.AFTER_SECURITY)
class BodyLimitFilter(
    private val problems: ProblemWriter,
) : OncePerRequestFilter() {
    override fun doFilterInternal(
        request: HttpServletRequest,
        response: HttpServletResponse,
        chain: FilterChain,
    ) {
        // A body sent in chunks does not say its size, so what was read counts too.
        val body = if (request.contentLengthLong > MAX_BODY_BYTES) null else request.inputStream.readNBytes(MAX_READ)
        if (body == null || body.size > MAX_BODY_BYTES) {
            problems.write(request, response, HttpStatus.CONTENT_TOO_LARGE)
        } else {
            chain.doFilter(CachedBodyRequest(request, body), response)
        }
    }

    companion object {
        // Spring Security's filters are at -100, and a filter without an order, as IdempotencyFilter, comes last.
        internal const val AFTER_SECURITY = 0

        const val MAX_BODY_BYTES = 1024 * 1024

        private const val MAX_READ = MAX_BODY_BYTES + 1
    }
}
