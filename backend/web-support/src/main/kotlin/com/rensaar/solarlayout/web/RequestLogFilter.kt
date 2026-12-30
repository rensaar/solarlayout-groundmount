package com.rensaar.solarlayout.web

import jakarta.servlet.FilterChain
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.slf4j.LoggerFactory
import org.slf4j.MDC
import org.springframework.core.Ordered
import org.springframework.core.annotation.Order
import org.springframework.http.HttpStatus
import org.springframework.stereotype.Component
import org.springframework.web.filter.OncePerRequestFilter
import org.springframework.web.servlet.HandlerMapping
import java.util.concurrent.TimeUnit

/**
 * Writes 1 log line for each request: the route, the status, the code of the
 * problem and how long it took, with the IDs in [LogContext]. So "my import
 * failed at 3 pm" is answered by the project's ID.
 *
 * The line has the route's pattern and not the address, which can hold
 * anything. It runs around the security filters, inside the one that starts
 * the trace. The health checks of the load balancer are left out.
 */
@Component
@Order(RequestLogFilter.AFTER_TRACING)
class RequestLogFilter : OncePerRequestFilter() {
    override fun shouldNotFilter(request: HttpServletRequest) = request.requestURI.startsWith("/actuator/")

    override fun doFilterInternal(
        request: HttpServletRequest,
        response: HttpServletResponse,
        chain: FilterChain,
    ) {
        val before = MDC.getCopyOfContextMap().orEmpty()
        val start = System.nanoTime()
        // What it stays at when an exception passes through.
        var status = HttpStatus.INTERNAL_SERVER_ERROR.value()
        try {
            chain.doFilter(request, response)
            status = response.status
        } finally {
            (
                request.getAttribute(
                    HandlerMapping.URI_TEMPLATE_VARIABLES_ATTRIBUTE,
                ) as? Map<*, *>
            )?.let(LogContext::setIds)
            write(request, status, TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - start))
            MDC.setContextMap(before)
        }
    }

    private fun write(
        request: HttpServletRequest,
        status: Int,
        milliseconds: Long,
    ) {
        val line = log.atInfo().addKeyValue("method", request.method).addKeyValue("status", status)
        // Neither is there for each request: a refused sign-in reaches no route.
        request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE)?.let { line.addKeyValue("route", "$it") }
        request.getAttribute(ProblemErrorController.PROBLEM_CODE)?.let { line.addKeyValue("problem", it) }
        line.addKeyValue("milliseconds", milliseconds).log("Answered a request")
    }

    companion object {
        // Spring Boot starts the trace in the filter at the highest precedence + 1.
        internal const val AFTER_TRACING = Ordered.HIGHEST_PRECEDENCE + 10

        private val log = LoggerFactory.getLogger(RequestLogFilter::class.java)
    }
}
