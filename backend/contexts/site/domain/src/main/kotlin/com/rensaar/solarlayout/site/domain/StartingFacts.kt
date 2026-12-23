package com.rensaar.solarlayout.site.domain

/**
 * What a shape starts with when it is new, and no plot or obstacle that the
 * site has: its name in the file, or a default 1 of these [names], and for an
 * obstacle the type that this name stands for in the [suggestions] (A114).
 */
class StartingFacts(
    private val suggestions: SiteSuggestions,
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

    private fun asNew(shape: DraftShape): DraftShape {
        val mark = checkNotNull(shape.match).id.mark
        val new = shape.markedAs(mark).withFacts(DraftFacts(null)).copy(match = null, name = shape.nameInFile)
        val type = if (mark == Mark.OBSTACLE) suggestions.typeOf(new) else null
        return type?.let { new.asObstacle(new.name.orEmpty(), it) } ?: new
    }
}
