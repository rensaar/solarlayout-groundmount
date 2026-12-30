package com.rensaar.solarlayout.web

import com.rensaar.solarlayout.application.Actor
import org.slf4j.MDC

/**
 * Whose request this is, on each log line that it writes from then on
 * (architecture, "Observability"). IDs only: a name is a customer's.
 * [RequestLogFilter] takes it away when the request ends.
 */
object LogContext {
    private const val TENANT = "tenantId"
    private const val USER = "userId"
    private const val PROJECT = "projectId"

    // An ID as the API writes it (ADR 011), and not what somebody typed into an address.
    private val ID = Regex("[a-z]{2,10}_[0-9a-z]{26}")

    fun setActor(actor: Actor) {
        MDC.put(TENANT, "${actor.tenantId}")
        MDC.put(USER, "${actor.userId}")
    }

    /** The project [id] of what the request names, such as an import. */
    fun setProject(id: String) = MDC.put(PROJECT, id)

    /** The IDs among the [variables] of the request's address, under their names in the contract. */
    internal fun setIds(variables: Map<*, *>) =
        variables.forEach { (name, value) -> if (ID.matches("$value")) MDC.put("$name", "$value") }
}
