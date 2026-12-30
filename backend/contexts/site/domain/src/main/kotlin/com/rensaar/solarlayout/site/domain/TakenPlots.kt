package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.Polygon
import org.locationtech.jts.index.quadtree.Quadtree
import kotlin.math.min

/**
 * The shapes that are plots of the site so far, found by where they lie. An outline and
 * an area inside it are never both taken (A113), unless the site has 2 plots
 * like that ([PlotsInside]).
 */
internal class TakenPlots {
    private val index = Quadtree()

    /** The [plot] is the 1 with this [id]. */
    fun add(
        plot: Candidate,
        id: PlotId,
    ) {
        plot.polygon?.let { index.insert(plot.extent, TakenPlot(id, it)) }
    }

    /** Those that lie inside the [candidate], or that it lies inside. */
    fun nestedWith(candidate: Candidate): Sequence<TakenPlot> {
        val drawn = candidate.polygon ?: return emptySequence()
        return index
            .query(candidate.extent)
            .asSequence()
            .map { it as TakenPlot }
            .filter { areNested(it.drawn, drawn) }
    }
}

/** A shape, as [drawn], that was taken as the plot with this [id]. */
internal class TakenPlot(
    val id: PlotId,
    val drawn: Polygon,
)

/** Whether 1 of these shapes, as a plot, lies inside the other. */
internal fun areNested(
    one: DraftShape,
    other: DraftShape,
    plane: LocalPlane,
) = Candidate(one, plane).polygon?.let { drawn ->
    Candidate(other, plane).polygon?.let { areNested(drawn, it) }
} ?: false

/** Whether 1 of these areas lies inside the other: at least 95% of the smaller (A43). */
internal fun areNested(
    one: Polygon,
    other: Polygon,
): Boolean {
    val most = min(one.area, other.area) * Enclosure.INSIDE
    return one.envelopeInternal.intersection(other.envelopeInternal).area >= most &&
        sharedSquareMetres(one, other) >= most
}
