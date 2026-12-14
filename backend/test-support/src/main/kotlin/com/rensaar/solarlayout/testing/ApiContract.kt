package com.rensaar.solarlayout.testing

import com.atlassian.oai.validator.OpenApiInteractionValidator
import com.atlassian.oai.validator.model.Request
import com.atlassian.oai.validator.model.SimpleRequest
import com.atlassian.oai.validator.model.SimpleResponse
import com.atlassian.oai.validator.report.SimpleValidationReportFormat
import com.atlassian.oai.validator.report.ValidationReport
import org.springframework.test.web.servlet.MvcResult
import org.springframework.test.web.servlet.ResultMatcher
import java.io.File

/**
 * An OpenAPI contract from `contracts/`, to check that a MockMvc exchange
 * matches it: the path, parameters, status, headers and body schema. The
 * adapter-web convention sets the `contracts.dir` system property.
 *
 * The validator library's own MockMvc module still uses `javax.servlet`, so
 * this adapts Spring's `jakarta` requests to its core API.
 */
class ApiContract(
    name: String,
) {
    private val validator =
        OpenApiInteractionValidator
            .createForSpecificationUrl(File(contractsDirectory(), "$name.yaml").toURI().toString())
            .build()

    /** Fails the test if the request or the response breaks the contract. */
    fun matches() = ResultMatcher { result -> check(validator.validate(request(result), response(result))) }

    /**
     * Fails the test if the response breaks the contract. For a test that
     * sends a request outside the contract on purpose, to see the error.
     */
    fun responseMatches() =
        ResultMatcher { result ->
            val method = Request.Method.valueOf(checkNotNull(result.request.method))
            check(validator.validateResponse(checkNotNull(result.request.requestURI), method, response(result)))
        }

    private fun check(report: ValidationReport) {
        if (report.hasErrors()) {
            throw AssertionError(
                "The exchange breaks the contract:\n" + SimpleValidationReportFormat.getInstance().apply(report),
            )
        }
    }

    private fun request(result: MvcResult): SimpleRequest {
        val request = result.request
        val builder = SimpleRequest.Builder(request.method, request.requestURI)
        request.headerNames.asSequence().forEach { builder.withHeader(it, request.getHeaders(it).toList()) }
        request.parameterMap.forEach { (name, values) -> builder.withQueryParam(name, values.toList()) }
        request.contentAsString?.takeIf { it.isNotEmpty() }?.let(builder::withBody)
        return builder.build()
    }

    private fun response(result: MvcResult): SimpleResponse {
        val response = result.response
        val builder = SimpleResponse.Builder(response.status)
        response.headerNames.forEach { builder.withHeader(it, response.getHeaders(it)) }
        response.contentAsString.takeIf { it.isNotEmpty() }?.let(builder::withBody)
        return builder.build()
    }

    private fun contractsDirectory() =
        File(checkNotNull(System.getProperty("contracts.dir")) { "The contracts.dir system property is not set" })
}
