package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.Geometry
import org.locationtech.jts.geom.Polygon

/**
 * Tells which plots of the [current] revision lie inside another one, or in
 * its hole. A new file may then draw an outline and an area inside it, and
 * each is the plot that it was, also when it changed (A120).
 */
internal class PlotsInside(
    private val current: SiteRevision,
    private val plane: LocalPlane,
) {
    private val filled = mutableMapOf<PlotId, Polygon>()

    /**
     * Whether the shape [drawn] can be the plot with this [id] beside each of
     * the [nested] ones. The file draws the areas [near] a plot, and nobody
     * has taken them yet.
     *
     * A plot inside another one along its edge looks like 2 plots that touch,
     * and the outline of these is neither of them. So then nothing else in the
     * file may draw the outer plot.
     */
    fun canBeBoth(
        id: PlotId,
        drawn: Polygon,
        nested: Sequence<TakenPlot>,
        near: (PlotId) -> List<Polygon>,
    ): Boolean =
        nested.all { other ->
            val isOuter = drawn.area > other.drawn.area
            val (outer, inner) = if (isOuter) id to other.id else other.id to id
            val outline = if (isOuter) drawn else other.drawn
            isInside(inner, outer) || (nested.drop(1).none() && !near(outer).drawPartOf(outline, outer))
        }

    private fun isInside(
        inner: PlotId,
        outer: PlotId,
    ): Boolean {
        val land = plane.polygonOf(current.plot(inner).shape)
        return land.area < filled(outer).area && areNested(land, filled(outer))
    }

    private fun filled(id: PlotId) = filled.getOrPut(id) { plane.polygonOf(AreaShape(current.plot(id).shape.outer)) }

    /** Whether areas smaller than the [outline] cover half of the plot with this [id]. */
    private fun List<Polygon>.drawPartOf(
        outline: Polygon,
        id: PlotId,
    ) = filter { it.area < outline.area - DRAWING_ERROR }.coverHalfOf(plane.polygonOf(current.plot(id).shape))
}

/** Whether these areas together cover at least half of the [land]. */
internal fun List<Polygon>.coverHalfOf(land: Polygon) = map { Overlay.OnGrid.shared(land, it) }.areHalfOf(land)

/** Whether these parts of the [land] together are at least half of it. */
internal fun List<Geometry>.areHalfOf(land: Polygon): Boolean {
    val half = land.area * HALF
    return sumOf { it.area } >= half && Overlay.OnGrid.union(this).area >= half
}

/** How alike 2 areas are, from 0 to 1: the land that both cover, divided by the land that they cover together. */
internal fun likeness(
    one: Polygon,
    other: Polygon,
): Double {
    val shared = sharedSquareMetres(one, other)
    return shared / (one.area + other.area - shared)
}

private const val HALF = 0.5
