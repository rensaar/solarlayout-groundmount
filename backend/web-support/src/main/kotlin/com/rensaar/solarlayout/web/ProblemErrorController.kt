package com.rensaar.solarlayout.web

import jakarta.servlet.RequestDispatcher
import jakarta.servlet.http.HttpServletRequest
import org.springframework.boot.webmvc.error.ErrorController
import org.springframework.http.HttpStatusCode
import org.springframework.http.MediaType
import org.springframework.http.ProblemDetail
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

/**
 * Errors raised outside a controller, such as by a servlet filter, reach the
 * container's error page, `/error`. This replaces Spring Boot's default error
 * body there with a Problem Details response from the catalog.
 */
@RestController
class ProblemErrorController(
    private val problems: ProblemFactory,
) : ErrorController {
    @RequestMapping("\${server.error.path:/error}")
    fun error(request: HttpServletRequest): ResponseEntity<ProblemDetail> {
        val status =
            HttpStatusCode.valueOf(request.getAttribute(RequestDispatcher.ERROR_STATUS_CODE) as? Int ?: SERVER_ERROR)
        val path = request.getAttribute(RequestDispatcher.ERROR_REQUEST_URI) as? String
        return ResponseEntity
            .status(status)
            .contentType(MediaType.APPLICATION_PROBLEM_JSON)
            .body(problems.forStatus(status, path))
    }

    private companion object {
        const val SERVER_ERROR = 500
    }
}
