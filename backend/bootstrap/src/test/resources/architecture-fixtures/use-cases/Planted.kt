package com.rensaar.solarlayout.planted.application

/** A use case that skips UseCase, so no access check runs before it. */
class DeleteEverything {
    operator fun invoke(tenant: String) = tenant
}

/** Extends UseCase, so the rule passes it. */
class ListProjects : UseCase<Unit, List<String>>(Access.AnyMember) {
    override fun execute(
        actor: Actor,
        command: Unit,
    ) = emptyList<String>()
}
