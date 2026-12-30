package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.site.application.LandFileLimit
import com.rensaar.solarlayout.site.application.ProjectReadOnly
import com.rensaar.solarlayout.site.application.UnreadableLandFile
import com.rensaar.solarlayout.site.domain.Area
import com.rensaar.solarlayout.site.domain.ChangeInProgress
import com.rensaar.solarlayout.site.domain.ChangeRefused
import com.rensaar.solarlayout.site.domain.ConfirmationRefused
import com.rensaar.solarlayout.site.domain.DraftNotNamed
import com.rensaar.solarlayout.site.domain.ImportClosed
import com.rensaar.solarlayout.site.domain.LandRefused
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
import java.util.Locale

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

    /** The problem names the limit, in bytes for the app and in its words for a person (Q52). */
    @ExceptionHandler(UnreadableLandFile.TooLarge::class)
    fun handleTooLarge(
        ex: UnreadableLandFile.TooLarge,
        request: WebRequest,
    ): ResponseEntity<ProblemDetail> {
        val response = respond(ex.code, HttpStatus.UNPROCESSABLE_CONTENT, request, listOf(ex.limit.inWords()))
        response.body?.setProperty("limit", ex.limit.bytes)
        return response
    }

    @ExceptionHandler(NoUsableShape::class)
    fun handleNoShape(request: WebRequest) = respond("land-file-no-shape", HttpStatus.UNPROCESSABLE_CONTENT, request)

    /** The problem names the draft, so that the client can open it. */
    @ExceptionHandler(ChangeInProgress::class)
    fun handleInProgress(
        ex: ChangeInProgress,
        request: WebRequest,
    ): ResponseEntity<ProblemDetail> {
        val response = respond("change-in-progress", HttpStatus.CONFLICT, request)
        response.body?.setProperty("importId", "${ex.importId}")
        return response
    }

    /** What the import, the project or its site is now refuses the change. */
    @ExceptionHandler(ImportClosed::class, ProjectReadOnly::class, ProjectHasSite::class, DraftNotNamed::class)
    fun handleState(
        ex: RuntimeException,
        request: WebRequest,
    ): ResponseEntity<ProblemDetail> {
        val code =
            when (ex) {
                is ProjectReadOnly -> "project-archived"
                is ProjectHasSite -> "project-has-site"
                is DraftNotNamed -> "draft-not-named"
                else -> "site-import-closed"
            }
        return respond(code, HttpStatus.CONFLICT, request)
    }

    /** A change to a shape names it in the address, so a shape that is not there is a 404. */
    @ExceptionHandler(UnknownShape::class)
    fun handleUnknownShape(request: WebRequest) = respond("not-found", HttpStatus.NOT_FOUND, request)

    @ExceptionHandler(ChangeRefused::class)
    fun handleRefused(
        ex: ChangeRefused,
        request: WebRequest,
    ): ResponseEntity<ProblemDetail> {
        val status = if (ex.reason in REFUSED_BY_STATE) HttpStatus.CONFLICT else HttpStatus.UNPROCESSABLE_CONTENT
        val code =
            ex.reason.name
                .lowercase()
                .replace('_', '-')
        val response = respond(code, status, request)
        if (ex.passedOver.isNotEmpty()) {
            response.body?.setProperty("passedOver", ex.passedOver.map { it.toResponse() })
        }
        return response
    }

    /** The problem names both figures, for the app and in its words for a person (Q117). */
    @ExceptionHandler(LandRefused::class)
    fun handleTooMuchLand(
        ex: LandRefused,
        request: WebRequest,
    ): ResponseEntity<ProblemDetail> {
        val words = listOf(ex.tooMuchLand.area.inWords(), ex.tooMuchLand.limit.inWords())
        val response = respond("too-much-land", HttpStatus.UNPROCESSABLE_CONTENT, request, words)
        response.body?.setProperty("tooMuchLand", ex.tooMuchLand.toResponse())
        return response
    }

    @ExceptionHandler(ConfirmationRefused::class)
    fun handleNotReady(
        ex: ConfirmationRefused,
        request: WebRequest,
    ): ResponseEntity<ProblemDetail> {
        val reasons = ex.problems.toResponse()
        val response = respond("site-import-not-ready", HttpStatus.CONFLICT, request)
        response.body?.setProperty("problems", reasons)
        return response
    }

    private fun respond(
        code: String,
        status: HttpStatus,
        request: WebRequest,
        values: List<Any> = emptyList(),
    ): ResponseEntity<ProblemDetail> {
        val path = (request as? ServletWebRequest)?.request?.requestURI
        return ResponseEntity.status(status).body(problems.create(code, status, path, values))
    }
}

/** The refusals that come from the draft's state, and not from what the change asks. */
private val REFUSED_BY_STATE =
    setOf(
        Refusal.SHAPES_ARE_FIXED,
        Refusal.IMPORT_FROM_A_FILE,
        Refusal.SHAPE_FROM_A_FILE,
        Refusal.NOTHING_TO_UNDO,
        Refusal.NOTHING_TO_REDO,
    )

private const val BYTES_IN_A_MEGABYTE = 1024.0 * 1024

/** The limit as a person reads it: "25 MB", or "0.5 MB" when it is not whole. */
internal fun LandFileLimit.inWords(): String {
    val megabytes = bytes / BYTES_IN_A_MEGABYTE
    val number = if (megabytes % 1.0 == 0.0) megabytes.toLong().toString() else "%.1f".format(Locale.ROOT, megabytes)
    return "$number MB"
}

private const val SQUARE_METRES_IN_A_HECTARE = 10_000.0

/** The area as a person reads it: "12,450.3 ha", or "10,000 ha" when it is whole. */
private fun Area.inWords() =
    "%,.1f".format(Locale.ROOT, squareMetres / SQUARE_METRES_IN_A_HECTARE).removeSuffix(".0") + " ha"

/** The catalog of the problems above. */
@Configuration(proxyBeanMethods = false)
class SiteProblems {
    @Bean
    fun siteProblemCatalog() = ProblemCatalog("messages/site-problems")
}
