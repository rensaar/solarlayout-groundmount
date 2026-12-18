package com.rensaar.solarlayout.web

import com.rensaar.solarlayout.sharedkernel.Violation
import org.springframework.context.i18n.LocaleContextHolder
import org.springframework.context.support.ResourceBundleMessageSource
import org.springframework.http.HttpStatus
import org.springframework.http.HttpStatusCode
import org.springframework.http.ProblemDetail
import org.springframework.stereotype.Component
import java.net.URI

/**
 * A catalog of problems: a properties file with a title and a detail for each
 * problem code, as `problem.<code>.title` and `problem.<code>.detail`. The
 * text follows Rensaar Voice and passes the voice linter (make verify).
 */
class ProblemCatalog(
    val basename: String,
)

/**
 * Builds the body of every error response. A problem's text comes only from
 * a catalog, never from an exception, so no internal detail reaches a client.
 * A code with no catalog entry is a programming error and fails loudly.
 */
@Component
class ProblemFactory(
    catalogs: List<ProblemCatalog>,
) {
    private val messages =
        ResourceBundleMessageSource().apply {
            catalogs.forEach { addBasenames(it.basename) }
            setDefaultEncoding(Charsets.UTF_8.name())
            setFallbackToSystemLocale(false)
        }

    /**
     * The problem [code], answered with [status], for the request to [path].
     * [values] fill the detail's `{0}`, `{1}` and so on.
     */
    fun create(
        code: String,
        status: HttpStatusCode,
        path: String?,
        values: List<Any> = emptyList(),
    ): ProblemDetail =
        ProblemDetail.forStatus(status).apply {
            type = URI.create("$TYPE_PREFIX$code")
            title = text(code, "title")
            detail = text(code, "detail", values)
            instance = path?.let(URI::create)
        }

    /**
     * The 422 problem for input that breaks [violations], with an
     * `errors` entry for each: the field, the rule's code and the rule's text.
     */
    fun validation(
        violations: List<Violation>,
        path: String?,
    ): ProblemDetail =
        create(VALIDATION_FAILED, HttpStatus.UNPROCESSABLE_CONTENT, path).apply {
            setProperty(
                "errors",
                violations.map {
                    listOfNotNull(
                        "field" to it.field,
                        "code" to it.code.code,
                        "detail" to ruleText(it),
                        it.limit?.let { limit -> "limit" to limit },
                    ).toMap()
                },
            )
        }

    /** The generic problem for an error that has only an HTTP [status]. */
    fun forStatus(
        status: HttpStatusCode,
        path: String?,
    ): ProblemDetail = create(genericCode(status), status, path)

    private fun text(
        code: String,
        part: String,
        values: List<Any> = emptyList(),
    ) = messages.getMessage(
        "problem.$code.$part",
        // Without values the text is not a message format, so an apostrophe in it stays as written.
        values.takeIf { it.isNotEmpty() }?.toTypedArray(),
        LocaleContextHolder.getLocale(),
    )

    private fun ruleText(violation: Violation) =
        messages.getMessage(
            "violation.${violation.code.code}.detail",
            arrayOf<Any>(violation.limit ?: 0),
            LocaleContextHolder.getLocale(),
        )

    private fun genericCode(status: HttpStatusCode): String =
        GENERIC_CODES[status.value()] ?: if (status.is4xxClientError) "request-rejected" else "internal-error"

    companion object {
        /** Problem types are URNs: stable names that promise no web page (ADR 025). */
        const val TYPE_PREFIX = "urn:solarlayout:problem:"

        /** The problem of input that breaks 1 or more rules (ADR 031). */
        const val VALIDATION_FAILED = "validation-failed"

        private val GENERIC_CODES =
            mapOf(
                400 to "bad-request",
                401 to "authentication-required",
                403 to "access-denied",
                404 to "not-found",
                405 to "method-not-allowed",
                406 to "not-acceptable",
                413 to "payload-too-large",
                415 to "unsupported-media-type",
                503 to "service-unavailable",
            )
    }
}
