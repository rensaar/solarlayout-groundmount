package com.rensaar.solarlayout.site.domain

import java.time.Instant

/** The plots that the user ticked in a draft, and has not chosen yet. */
sealed interface TickedPlots {
    /** Suggested outlines, by their numbers. */
    data class Outlines(
        val numbers: Set<Int>,
    ) : TickedPlots

    /** Shapes, by their places. A plot that is not among them counts as left out. */
    data class Shapes(
        val places: Set<Int>,
    ) : TickedPlots
}

/**
 * How large the land would be with the [ticked] plots, when that is more than
 * the [limit], and null otherwise (Q117). The draft stays as it is.
 */
fun SiteImport.tooMuchLandWith(
    ticked: TickedPlots,
    limit: AreaLimit,
    words: ObstacleWords,
    names: DefaultNames,
    at: Instant,
): TooMuchLand? =
    limit.excessOf(
        when (ticked) {
            // What the plots match in the current revision does not change their land.
            is TickedPlots.Outlines -> acceptOutlines(ticked.numbers, words, names, current = null, at)

            is TickedPlots.Shapes -> withPlots(ticked.places)
        },
    )

/** The draft with the shapes at these [places] as its plots. A shape that cannot be a plot stays as it is. */
private fun SiteImport.withPlots(places: Set<Int>): SiteImport {
    val unknown = places - shapes.map { it.place }.toSet()
    if (unknown.isNotEmpty()) throw UnknownShape(unknown.first())
    val (ticked, others) = ownShapes.partition { it.place in places }
    val plots = ticked.filter { it.cannotBe(Mark.PLOT) == null }.map { it.markedAs(Mark.PLOT) }
    val leftOut = others.filter { it.mark == Mark.PLOT }.map { it.markedAs(Mark.LEFT_OUT) }
    return copy(shapes = shapes.with(plots + leftOut))
}
