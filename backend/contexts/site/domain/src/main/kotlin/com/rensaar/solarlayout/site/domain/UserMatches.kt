package com.rensaar.solarlayout.site.domain

/**
 * What the user said about matches in these [changes]: the [places] of the
 * shapes, and the [lands], which are the plots and obstacles that a shape got
 * or lost. The import matches none of them again (A107, A114). It is read from
 * the changes that are not undone, so Undo takes it back.
 */
internal class UserMatches(
    changes: List<DraftChange> = emptyList(),
) {
    private val said =
        changes
            .filter { !it.isUndone && it.action in ABOUT_MATCHES }
            .flatMap { it.shapes }
            .filter { it.match != null }

    val places: Set<Int> = said.map { it.place }.toSet()
    val lands: Set<LandId> =
        said.flatMap { listOfNotNull(it.match?.before?.id, it.match?.after?.id) }.toSet()

    private companion object {
        val ABOUT_MATCHES = setOf(UserAction.CONFIRM_MATCH, UserAction.MARK_AS_NEW)
    }
}
