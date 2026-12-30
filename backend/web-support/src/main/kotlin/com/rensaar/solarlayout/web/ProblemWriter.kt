package com.rensaar.solarlayout.web

import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.stereotype.Component
import tools.jackson.databind.json.JsonMapper

/**
 * Writes a Problem Details response from a servlet filter, such as the
 * security filters, which answer before any controller runs. The body has
 * the same fields and text as the problems controllers return.
 */
@Component
class ProblemWriter(
    private val problems: ProblemFactory,
    private val json: JsonMapper,
) {
    /** Answers [request] with the problem [code], or with the generic problem for [status] when [code] is null. */
    fun write(
        request: HttpServletRequest,
        response: HttpServletResponse,
        status: HttpStatus,
        code: String? = null,
    ) {
        val path = request.requestURI
        val problem = code?.let { problems.create(it, status, path) } ?: problems.forStatus(status, path)
        request.setAttribute(ProblemErrorController.PROBLEM_CODE, problem.code)
        response.status = status.value()
        response.contentType = MediaType.APPLICATION_PROBLEM_JSON_VALUE
        json.writeValue(
            response.outputStream,
            linkedMapOf(
                "type" to problem.type.toString(),
                "title" to problem.title,
                "status" to problem.status,
                "detail" to problem.detail,
                "instance" to problem.instance?.toString(),
            ).filterValues { it != null },
        )
    }
}
