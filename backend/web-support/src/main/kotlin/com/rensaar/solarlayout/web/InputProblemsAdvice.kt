package com.rensaar.solarlayout.web

import com.rensaar.solarlayout.application.StaleVersion
import com.rensaar.solarlayout.sharedkernel.InvalidInput
import com.rensaar.solarlayout.sharedkernel.Violation
import com.rensaar.solarlayout.sharedkernel.ViolationCode
import jakarta.validation.ConstraintViolationException
import org.springframework.core.Ordered
import org.springframework.core.annotation.Order
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpStatus
import org.springframework.http.ProblemDetail
import org.springframework.http.ResponseEntity
import org.springframework.http.converter.HttpMessageNotReadableException
import org.springframework.web.bind.MethodArgumentNotValidException
import org.springframework.web.bind.MissingRequestHeaderException
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice
import org.springframework.web.context.request.ServletWebRequest
import org.springframework.web.context.request.WebRequest
import org.springframework.web.method.annotation.HandlerMethodValidationException
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException
import tools.jackson.databind.DatabindException

/**
 * The problems of a request's input (ADR 031), ahead of [ProblemDetailsAdvice]:
 * input that breaks a rule, whether the contract's or the domain's, is a 422
 * with an entry for each field; a change from an old version is a 412, and
 * one without If-Match a 428.
 */
@RestControllerAdvice
@Order(Ordered.HIGHEST_PRECEDENCE)
class InputProblemsAdvice(
    private val problems: ProblemFactory,
) {
    /** A request body that breaks the contract's rules. */
    @ExceptionHandler(MethodArgumentNotValidException::class)
    fun handleInvalidBody(
        ex: MethodArgumentNotValidException,
        request: WebRequest,
    ) = validation(ex.bindingResult.fieldErrors.map(::violationOf), request)

    /** A parameter that breaks the contract's rules, validated by Spring MVC. */
    @ExceptionHandler(HandlerMethodValidationException::class)
    fun handleInvalidParameter(
        ex: HandlerMethodValidationException,
        request: WebRequest,
    ) = validation(violationsOf(ex), request)

    /** A parameter that breaks the contract's rules, validated on the @Validated API interface. */
    @ExceptionHandler(ConstraintViolationException::class)
    fun handleConstraintViolation(
        ex: ConstraintViolationException,
        request: WebRequest,
    ) = validation(ex.constraintViolations.map { violationOf(parameterNameOf(it), it) }, request)

    /**
     * A body that is JSON but leaves out a required property, or holds a
     * value of the wrong type or 1 that its list does not have, is a 422 on
     * that property. Any other unreadable body is a 400.
     */
    @ExceptionHandler(HttpMessageNotReadableException::class)
    fun handleUnreadableBody(
        ex: HttpMessageNotReadableException,
        request: WebRequest,
    ): ResponseEntity<ProblemDetail> {
        val mismatch =
            generateSequence<Throwable>(
                ex,
            ) { it.cause }.filterIsInstance<DatabindException>().firstOrNull()
        val field =
            mismatch
                ?.path
                ?.mapNotNull { it.propertyName }
                ?.joinToString(".")
                .orEmpty()
        return if (mismatch == null || field.isEmpty()) {
            problem(HttpStatus.BAD_REQUEST, request)
        } else {
            val missing = mismatch.originalMessage.startsWith(MISSING_PROPERTY)
            validation(
                listOf(Violation(field, if (missing) ViolationCode.REQUIRED else ViolationCode.INVALID)),
                request,
            )
        }
    }

    /** A path or query parameter of the wrong type, such as an unknown enum value, is a 422 on that parameter. */
    @ExceptionHandler(MethodArgumentTypeMismatchException::class)
    fun handleParameterType(
        ex: MethodArgumentTypeMismatchException,
        request: WebRequest,
    ) = validation(listOf(Violation(ex.name, ViolationCode.INVALID)), request)

    /** A change without If-Match is a 428; another missing header, a 400. */
    @ExceptionHandler(MissingRequestHeaderException::class)
    fun handleMissingHeader(
        ex: MissingRequestHeaderException,
        request: WebRequest,
    ): ResponseEntity<ProblemDetail> =
        if (ex.headerName.equals(HttpHeaders.IF_MATCH, ignoreCase = true)) {
            problem(HttpStatus.PRECONDITION_REQUIRED, request, PRECONDITION_REQUIRED)
        } else {
            problem(HttpStatus.BAD_REQUEST, request)
        }

    /** Input the domain refuses. */
    @ExceptionHandler(InvalidInput::class)
    fun handleInvalidInput(
        ex: InvalidInput,
        request: WebRequest,
    ) = validation(ex.violations, request)

    @ExceptionHandler(StaleVersion::class)
    fun handleStaleVersion(request: WebRequest) = problem(HttpStatus.PRECONDITION_FAILED, request, PRECONDITION_FAILED)

    private fun validation(
        violations: List<Violation>,
        request: WebRequest,
    ): ResponseEntity<ProblemDetail> =
        ResponseEntity.status(HttpStatus.UNPROCESSABLE_CONTENT).body(problems.validation(violations, request.path))

    private fun problem(
        status: HttpStatus,
        request: WebRequest,
        code: String? = null,
    ): ResponseEntity<ProblemDetail> =
        ResponseEntity
            .status(status)
            .body(code?.let { problems.create(it, status, request.path) } ?: problems.forStatus(status, request.path))

    private val WebRequest.path: String?
        get() = (this as? ServletWebRequest)?.request?.requestURI

    private companion object {
        const val PRECONDITION_REQUIRED = "precondition-required"
        const val PRECONDITION_FAILED = "precondition-failed"

        // Jackson's message for a required creator property the body leaves out.
        const val MISSING_PROPERTY = "Missing required creator property"
    }
}
