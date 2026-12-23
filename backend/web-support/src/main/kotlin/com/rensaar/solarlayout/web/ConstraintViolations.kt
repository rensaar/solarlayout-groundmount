package com.rensaar.solarlayout.web

import com.rensaar.solarlayout.sharedkernel.Violation
import com.rensaar.solarlayout.sharedkernel.ViolationCode
import jakarta.validation.ConstraintViolation
import jakarta.validation.ElementKind
import jakarta.validation.Path
import org.springframework.core.MethodParameter
import org.springframework.core.annotation.AnnotatedMethod
import org.springframework.validation.FieldError
import org.springframework.validation.method.MethodValidationResult
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestHeader
import org.springframework.web.bind.annotation.RequestParam

/*
 * Bean Validation's findings as the API's violations (ADR 031), named as the
 * request names each field: a body property by its path, a parameter by
 * its header or query name.
 */

/**
 * The shared code of a broken contract constraint: a missing value is
 * required; a text shorter than its minimum is blank, one longer than its
 * maximum too long; a list outside its bounds has too few or too many items;
 * any other rule, invalid.
 */
internal fun violationOf(
    field: String,
    violation: ConstraintViolation<*>,
): Violation {
    val attributes = violation.constraintDescriptor.attributes
    return when (violation.constraintDescriptor.annotation.annotationClass.simpleName) {
        "NotNull" -> {
            Violation(field, ViolationCode.REQUIRED)
        }

        "Size" -> {
            sizeViolationOf(field, violation.invalidValue, attributes["min"] as Int, attributes["max"] as Int)
        }

        else -> {
            Violation(field, ViolationCode.INVALID)
        }
    }
}

/** The violation of a [value] whose size is outside [min] to [max]: a list by its items, a text by its characters. */
private fun sizeViolationOf(
    field: String,
    value: Any?,
    min: Int,
    max: Int,
): Violation =
    when {
        value is Collection<*> && value.size < min -> Violation(field, ViolationCode.TOO_FEW, min.toLong())
        value is Collection<*> -> Violation(field, ViolationCode.TOO_MANY, max.toLong())
        value is CharSequence && value.length < min -> Violation(field, ViolationCode.BLANK)
        else -> Violation(field, ViolationCode.TOO_LONG, max.toLong())
    }

/** The violation of a body property. */
internal fun violationOf(error: FieldError): Violation =
    runCatching { error.unwrap(ConstraintViolation::class.java) }
        .getOrNull()
        ?.let { violationOf(error.field, it) }
        ?: Violation(error.field, ViolationCode.INVALID)

/** The violations of a method's parameters, as Spring MVC's own validation reports them. */
internal fun violationsOf(result: MethodValidationResult): List<Violation> =
    result.parameterValidationResults.flatMap { parameter ->
        val field = requestNameOf(parameter.methodParameter)
        parameter.resolvableErrors.map { error ->
            runCatching { parameter.unwrap<ConstraintViolation<*>>(error, ConstraintViolation::class.java) }
                .getOrNull()
                ?.let { violationOf(field, it) }
                ?: Violation(field, ViolationCode.INVALID)
        }
    }

/**
 * The request's name of the parameter a method validation [violation]
 * names, found on the controller's method or the API interface it
 * implements.
 */
internal fun parameterNameOf(violation: ConstraintViolation<*>): String {
    val nodes = violation.propertyPath.toList()
    val method = nodes.firstOrNull { it.kind == ElementKind.METHOD }?.`as`(Path.MethodNode::class.java)
    val parameter = nodes.firstOrNull { it.kind == ElementKind.PARAMETER }?.`as`(Path.ParameterNode::class.java)
    val declared =
        method?.let { node ->
            violation.rootBeanClass.methods.firstOrNull {
                it.name == node.name && it.parameterTypes.toList() == node.parameterTypes
            }
        }
    return when {
        parameter == null -> violation.propertyPath.toString()
        declared == null -> parameter.name
        else -> requestNameOf(AnnotatedMethod(declared).methodParameters[parameter.parameterIndex])
    }
}

private fun requestNameOf(parameter: MethodParameter): String =
    parameter.getParameterAnnotation(RequestHeader::class.java)?.let { it.name.ifEmpty { it.value } }
        ?: parameter.getParameterAnnotation(RequestParam::class.java)?.let { it.name.ifEmpty { it.value } }
        ?: parameter.getParameterAnnotation(PathVariable::class.java)?.let { it.name.ifEmpty { it.value } }
        ?: parameter.parameterName.orEmpty()
