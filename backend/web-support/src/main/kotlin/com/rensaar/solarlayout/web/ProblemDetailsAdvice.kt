package com.rensaar.solarlayout.web

import com.rensaar.solarlayout.application.AccessDenied
import com.rensaar.solarlayout.application.NotFound
import org.slf4j.LoggerFactory
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpStatus
import org.springframework.http.HttpStatusCode
import org.springframework.http.ProblemDetail
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice
import org.springframework.web.context.request.ServletWebRequest
import org.springframework.web.context.request.WebRequest
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler

/**
 * Turns every exception from a controller into a Problem Details response.
 * Spring MVC's own exceptions keep their status and headers (such as `Allow`
 * on a 405) but get their text from the catalog. Any other exception is a
 * 500, logged here with its stack trace and never shown to the client. A use
 * case that refuses its actor is a 403; a thing that does not exist, a 404.
 * Problems with the request's input come first, from [InputProblemsAdvice].
 */
@RestControllerAdvice
class ProblemDetailsAdvice(
    private val problems: ProblemFactory,
) : ResponseEntityExceptionHandler() {
    override fun handleExceptionInternal(
        ex: Exception,
        body: Any?,
        headers: HttpHeaders,
        statusCode: HttpStatusCode,
        request: WebRequest,
    ): ResponseEntity<Any>? =
        super.handleExceptionInternal(ex, problems.forStatus(statusCode, request.path), headers, statusCode, request)

    @ExceptionHandler(AccessDenied::class)
    fun handleAccessDenied(request: WebRequest): ResponseEntity<ProblemDetail> = problem(HttpStatus.FORBIDDEN, request)

    @ExceptionHandler(NotFound::class)
    fun handleNotFound(request: WebRequest): ResponseEntity<ProblemDetail> = problem(HttpStatus.NOT_FOUND, request)

    @ExceptionHandler(Exception::class)
    fun handleUnexpected(
        ex: Exception,
        request: WebRequest,
    ): ResponseEntity<ProblemDetail> {
        log.error("Unhandled exception for {}", request.path, WithoutMessages(ex))
        val status = HttpStatus.INTERNAL_SERVER_ERROR
        return ResponseEntity.status(status).body(problems.forStatus(status, request.path))
    }

    private fun problem(
        status: HttpStatus,
        request: WebRequest,
    ): ResponseEntity<ProblemDetail> = ResponseEntity.status(status).body(problems.forStatus(status, request.path))

    private val WebRequest.path: String?
        get() = (this as? ServletWebRequest)?.request?.requestURI

    private companion object {
        val log = LoggerFactory.getLogger(ProblemDetailsAdvice::class.java)
    }
}

/** The catalog of the generic problems above. */
@Configuration(proxyBeanMethods = false)
class GenericProblems {
    @Bean
    fun genericProblemCatalog() = ProblemCatalog("messages/problems")
}
