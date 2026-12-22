package com.rensaar.solarlayout.project.adapter.web

import com.rensaar.solarlayout.project.adapter.web.api.ProjectState
import com.rensaar.solarlayout.project.domain.ProjectArchived
import com.rensaar.solarlayout.project.domain.ProjectNotArchived
import com.rensaar.solarlayout.web.ProblemCatalog
import com.rensaar.solarlayout.web.ProblemFactory
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.core.Ordered
import org.springframework.core.annotation.Order
import org.springframework.core.convert.converter.Converter
import org.springframework.http.HttpStatus
import org.springframework.http.ProblemDetail
import org.springframework.http.ResponseEntity
import org.springframework.stereotype.Component
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice
import org.springframework.web.context.request.ServletWebRequest
import org.springframework.web.context.request.WebRequest

/** The project's own problems, ahead of the generic ones: a change that its state refuses is a 409 (ADR 046). */
@RestControllerAdvice
@Order(Ordered.HIGHEST_PRECEDENCE + 1)
class ProjectProblemsAdvice(
    private val problems: ProblemFactory,
) {
    @ExceptionHandler(ProjectArchived::class)
    fun handleArchived(request: WebRequest) = conflict("project-archived", request)

    @ExceptionHandler(ProjectNotArchived::class)
    fun handleNotArchived(request: WebRequest) = conflict("project-not-archived", request)

    private fun conflict(
        code: String,
        request: WebRequest,
    ): ResponseEntity<ProblemDetail> {
        val path = (request as? ServletWebRequest)?.request?.requestURI
        return ResponseEntity.status(HttpStatus.CONFLICT).body(problems.create(code, HttpStatus.CONFLICT, path))
    }
}

/** Reads the `state` query parameter in the contract's form, such as `archived`. */
@Component
class ProjectStateConverter : Converter<String, ProjectState> {
    override fun convert(source: String): ProjectState = ProjectState.forValue(source)
}

/** The catalog of the problems above. */
@Configuration(proxyBeanMethods = false)
class ProjectProblems {
    @Bean
    fun projectProblemCatalog() = ProblemCatalog("messages/project-problems")
}
