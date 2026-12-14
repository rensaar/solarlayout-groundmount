package com.rensaar.solarlayout.application

import com.rensaar.solarlayout.sharedkernel.Permission

/** What an actor needs to run a use case (ADR 026). */
sealed interface Access {
    fun grants(actor: Actor): Boolean

    /** Any member of the tenant. */
    data object AnyMember : Access {
        override fun grants(actor: Actor) = true
    }

    /** A member who holds [permission] in the tenant. */
    data class Requires(
        val permission: Permission,
    ) : Access {
        override fun grants(actor: Actor) = actor.holds(permission)
    }

    /** Platform staff, whichever tenant they act in (ADR 013). */
    data object Staff : Access {
        override fun grants(actor: Actor) = actor.staff
    }
}

/**
 * An application use case. [invoke] checks [access] before [execute] runs and
 * cannot be overridden, so no use case can skip its check. The architecture
 * tests fail when a class in an application layer has an `invoke` operator
 * and is not a use case, unless it is listed as running without an actor.
 */
abstract class UseCase<in C, out R>(
    val access: Access,
) {
    operator fun invoke(
        actor: Actor,
        command: C,
    ): R {
        if (!access.grants(actor)) throw AccessDenied(access)
        return execute(actor, command)
    }

    protected abstract fun execute(
        actor: Actor,
        command: C,
    ): R
}

/** Runs a use case that takes no command. */
operator fun <R> UseCase<Unit, R>.invoke(actor: Actor): R = invoke(actor, Unit)

/** The actor lacks the access a use case requires. The API answers 403. */
class AccessDenied(
    val required: Access,
) : RuntimeException("Access denied: requires $required")

/** The thing a use case looked for does not exist, or the actor may not know it exists. The API answers 404. */
class NotFound(
    what: String,
) : RuntimeException("Not found: $what")
