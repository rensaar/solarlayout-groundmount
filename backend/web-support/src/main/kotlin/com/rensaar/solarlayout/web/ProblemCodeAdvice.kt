package com.rensaar.solarlayout.web

import org.springframework.core.MethodParameter
import org.springframework.http.MediaType
import org.springframework.http.ProblemDetail
import org.springframework.http.converter.HttpMessageConverter
import org.springframework.http.server.ServerHttpRequest
import org.springframework.http.server.ServerHttpResponse
import org.springframework.http.server.ServletServerHttpRequest
import org.springframework.web.bind.annotation.RestControllerAdvice
import org.springframework.web.servlet.mvc.method.annotation.ResponseBodyAdvice

/** Notes the code of each problem that a request is answered with, for [RequestLogFilter]. */
@RestControllerAdvice
class ProblemCodeAdvice : ResponseBodyAdvice<Any> {
    override fun supports(
        returnType: MethodParameter,
        converterType: Class<out HttpMessageConverter<*>>,
    ) = true

    override fun beforeBodyWrite(
        body: Any?,
        returnType: MethodParameter,
        selectedContentType: MediaType,
        selectedConverterType: Class<out HttpMessageConverter<*>>,
        request: ServerHttpRequest,
        response: ServerHttpResponse,
    ): Any? {
        if (body is ProblemDetail && request is ServletServerHttpRequest) {
            request.servletRequest.setAttribute(ProblemErrorController.PROBLEM_CODE, body.code)
        }
        return body
    }
}

internal val ProblemDetail.code get() = type?.toString()?.removePrefix(ProblemFactory.TYPE_PREFIX)
