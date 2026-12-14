package com.rensaar.solarlayout.equipmentcatalog.adapter.web

import com.rensaar.solarlayout.equipmentcatalog.application.UnreadableSpecFile
import com.rensaar.solarlayout.equipmentcatalog.domain.ItemArchived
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

/**
 * The catalog's own problems, ahead of the generic ones: a change to an
 * archived item is a 409, and a file that gives no spec a 422 that names the
 * values it is about.
 */
@RestControllerAdvice
@Order(Ordered.HIGHEST_PRECEDENCE + 1)
class EquipmentProblemsAdvice(
    private val problems: ProblemFactory,
) {
    @ExceptionHandler(ItemArchived::class)
    fun handleArchived(request: WebRequest): ResponseEntity<ProblemDetail> =
        ResponseEntity
            .status(HttpStatus.CONFLICT)
            .body(problems.create(ITEM_ARCHIVED, HttpStatus.CONFLICT, request.path))

    @ExceptionHandler(UnreadableSpecFile::class)
    fun handleUnreadable(
        ex: UnreadableSpecFile,
        request: WebRequest,
    ): ResponseEntity<ProblemDetail> {
        val status = HttpStatus.UNPROCESSABLE_CONTENT
        val problem = problems.create(ex.code, status, request.path)
        when (ex) {
            is UnreadableSpecFile.Incomplete -> problem.setProperty("values", ex.missing)
            is UnreadableSpecFile.Invalid -> problem.setProperty("values", ex.fields)
            is UnreadableSpecFile.NotFound, is UnreadableSpecFile.WrongKind -> Unit
        }
        return ResponseEntity.status(status).body(problem)
    }

    private val WebRequest.path: String?
        get() = (this as? ServletWebRequest)?.request?.requestURI

    private companion object {
        const val ITEM_ARCHIVED = "item-archived"
    }
}

/** The catalog of the problems above. */
@Configuration(proxyBeanMethods = false)
class EquipmentProblems {
    @Bean
    fun equipmentCatalogProblems() = ProblemCatalog("messages/equipment-catalog-problems")
}
