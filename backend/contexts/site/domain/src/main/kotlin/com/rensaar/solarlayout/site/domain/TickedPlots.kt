package com.rensaar.solarlayout.site.domain

import java.time.Instant

/**
 * The plots that the user ticked in a draft, and has not chosen yet: suggested
 * outlines by their [numbers], and single shapes by their [places] (A161).
 */
data class TickedPlots(
    val numbers: Set<Int> = emptySet(),
    /** With them, what is ticked is all of the land. Null when only outlines could be ticked. */
    val places: Set<Int>? = null,
)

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
        if (ticked.numbers.isEmpty() && ticked.places != null) {
            withPlots(ticked.places)
        } else {
            // What the plots match in the current revision does not change their land.
            acceptLand(ticked.copy(places = ticked.places?.let(::ableToBePlots)), words, names, current = null, at)
        },
    )

/** Those of these [places] whose shapes can be plots. The others, such as points, have no land to measure. */
private fun SiteImport.ableToBePlots(places: Set<Int>) =
    places.filter { shapeAt(it).cannotBe(Mark.PLOT) == null }.toSet()

/** The draft with the shapes at these [places] as its plots. One that cannot be a plot has no land to measure. */
private fun SiteImport.withPlots(places: Set<Int>): SiteImport {
    val unknown = places - shapes.map { it.place }.toSet()
    if (unknown.isNotEmpty()) throw UnknownShape(unknown.first())
    val (ticked, others) = ownShapes.partition { it.place in places }
    val plots = ticked.map { it.markedAs(Mark.PLOT) }
    val leftOut = others.filter { it.mark == Mark.PLOT }.map { it.markedAs(Mark.LEFT_OUT) }
    return copy(shapes = shapes.with(plots + leftOut))
}
