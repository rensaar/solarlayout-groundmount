package com.rensaar.solarlayout.site.domain

/**
 * What a shape starts with when it is new, and no plot or obstacle that the
 * site has: its name in the file, or a default 1 of these [names], and for an
 * obstacle the type that this name stands for in the [suggestions] (A114). It
 * has no setback of its own.
 */
class StartingFacts(
    internal val suggestions: SiteSuggestions,
    private val names: DefaultNames,
) {
    /** The [matched] shapes of a draft with these [shapes], each as new. */
    internal fun asNew(
        matched: List<DraftShape>,
        shapes: List<DraftShape>,
    ): List<DraftShape> {
        val free = shapes.freeNames(names)
        return matched.map { asNew(it).named(free) }
    }

    /** The [draft] of a corrected file with the area at [place], which the user fixed, taken when it is new land. */
    internal fun takenIn(
        draft: SiteImport,
        place: Int,
        found: List<FoundOutline>,
    ) = draft.takingFixed(place, found, suggestions, names)

    private fun asNew(shape: DraftShape): DraftShape {
        val mark = checkNotNull(shape.match).id.mark
        val new =
            shape
                .markedAs(
                    mark,
                ).withFacts(DraftFacts(null))
                .copy(match = null, name = shape.nameInFile, ownSetback = null)
        val type = if (mark == Mark.OBSTACLE) suggestions.namedType(new) else null
        return type?.let { new.asObstacle(new.name.orEmpty(), it) } ?: new
    }
}
