package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.site.adapter.web.api.ReadinessProblem
import com.rensaar.solarlayout.site.application.UnreadableLandFile
import com.rensaar.solarlayout.site.domain.ChangeRefused
import com.rensaar.solarlayout.site.domain.ConfirmationRefused
import com.rensaar.solarlayout.site.domain.ImportClosed
import com.rensaar.solarlayout.site.domain.NoUsableShape
import com.rensaar.solarlayout.site.domain.ProjectHasSite
import com.rensaar.solarlayout.site.domain.Refusal
import com.rensaar.solarlayout.site.domain.UnknownShape
import com.rensaar.solarlayout.web.ProblemCatalog
import com.rensaar.solarlayout.web.ProblemFactory
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.core.Ordered
import org.springframework.core.annotation.Order
import org.springframework.http.HttpStatus
import org.springframework.http.ProblemDetail
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice
import org.springframework.web.context.request.ServletWebRequest
import org.springframework.web.context.request.WebRequest
import com.rensaar.solarlayout.site.adapter.web.api.ProblemKind as ApiProblemKind

/**
 * The site's own problems, ahead of the generic ones. A draft in the wrong
 * state is a 409. A file that gives no draft, and a change that a shape does
 * not allow, are a 422.
 */
@RestControllerAdvice
@Order(Ordered.HIGHEST_PRECEDENCE + 1)
class SiteProblemsAdvice(
    private val problems: ProblemFactory,
) {
    @ExceptionHandler(UnreadableLandFile::class)
    fun handleUnreadable(
        ex: UnreadableLandFile,
        request: WebRequest,
    ) = respond(ex.code, HttpStatus.UNPROCESSABLE_CONTENT, request)

    @ExceptionHandler(NoUsableShape::class)
    fun handleNoShape(request: WebRequest) = respond("land-file-no-shape", HttpStatus.UNPROCESSABLE_CONTENT, request)

    @ExceptionHandler(ImportClosed::class)
    fun handleClosed(request: WebRequest) = respond("site-import-closed", HttpStatus.CONFLICT, request)

    @ExceptionHandler(ProjectHasSite::class)
    fun handleProjectHasSite(request: WebRequest) = respond("project-has-site", HttpStatus.CONFLICT, request)

    /** A change to a shape names it in the address, so a shape that is not there is a 404. */
    @ExceptionHandler(UnknownShape::class)
    fun handleUnknownShape(request: WebRequest) = respond("not-found", HttpStatus.NOT_FOUND, request)

    @ExceptionHandler(ChangeRefused::class)
    fun handleRefused(
        ex: ChangeRefused,
        request: WebRequest,
    ): ResponseEntity<ProblemDetail> {
        val isState = ex.reason == Refusal.SHAPES_ARE_FIXED
        val status = if (isState) HttpStatus.CONFLICT else HttpStatus.UNPROCESSABLE_CONTENT
        return respond(
            ex.reason.name
                .lowercase()
                .replace('_', '-'),
            status,
            request,
        )
    }

    @ExceptionHandler(ConfirmationRefused::class)
    fun handleNotReady(
        ex: ConfirmationRefused,
        request: WebRequest,
    ): ResponseEntity<ProblemDetail> {
        val reasons = ex.problems.map { ReadinessProblem(ApiProblemKind.valueOf(it.kind.name), it.place) }
        val response = respond("site-import-not-ready", HttpStatus.CONFLICT, request)
        response.body?.setProperty("problems", reasons)
        return response
    }

    private fun respond(
        code: String,
        status: HttpStatus,
        request: WebRequest,
    ): ResponseEntity<ProblemDetail> {
        val path = (request as? ServletWebRequest)?.request?.requestURI
        return ResponseEntity.status(status).body(problems.create(code, status, path))
    }
}

/** The catalog of the problems above. */
@Configuration(proxyBeanMethods = false)
class SiteProblems {
    @Bean
    fun siteProblemCatalog() = ProblemCatalog("messages/site-problems")
}
