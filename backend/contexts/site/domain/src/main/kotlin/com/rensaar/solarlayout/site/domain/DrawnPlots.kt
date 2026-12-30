package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.Polygon

/** The plots at 2 places of a draft, the smaller first, which overlap. */
internal class OverlappingPlots(
    val one: Int,
    val other: Int,
) {
    val places get() = listOf(one, other)

    fun without(place: Int) = if (place == one) other else one
}

/**
 * The [plots] of a draft as they are [drawn], on 1 plane, with the [pairs] of
 * them that overlap. Finding the pairs is most of the work, so what follows
 * from other choices for 2 plots starts from these.
 */
internal class DrawnPlots private constructor(
    val plane: LocalPlane,
    val plots: List<DraftShape>,
    val drawn: Map<Int, Polygon>,
    /** Those that share more than 1 m² as they are drawn (A136), in the file's order. */
    val pairs: List<OverlappingPlots>,
) {
    /** The larger one first. Of 2 of the same size, the first in the file is the larger (A146). */
    fun largestFirst(pair: OverlappingPlots): List<Int> = pair.places.sortedByDescending { drawn.getValue(it).area }

    fun without(places: Set<Int>) = keeping { it !in places }

    /** With this [plot] after the others. */
    fun plus(plot: DraftShape): DrawnPlots {
        val polygon = plane.polygonOf(checkNotNull(plot.plotShape))
        val new = drawn.filterValues { overlap(it, polygon) }.keys.map { OverlappingPlots(it, plot.place) }
        return DrawnPlots(plane, plots + plot, drawn + (plot.place to polygon), pairs + new)
    }

    /** Only the plots at [places], those that overlap them, those that overlap these, and so on. */
    fun around(places: Set<Int>): DrawnPlots {
        val beside =
            (pairs.map { it.one to it.other } + pairs.map { it.other to it.one }).groupBy({ it.first }, { it.second })
        val found = places.toMutableSet()
        val next = ArrayDeque(places)
        while (next.isNotEmpty()) beside[next.removeFirst()].orEmpty().filterTo(next, found::add)
        return keeping { it in found }
    }

    private fun keeping(place: (Int) -> Boolean) =
        DrawnPlots(
            plane,
            plots.filter { place(it.place) },
            drawn.filterKeys(place),
            pairs.filter { it.places.all(place) },
        )

    companion object {
        /** Only plots that lie near each other are compared: the work grows with those pairs. */
        fun of(plots: List<DraftShape>): DrawnPlots {
            val plane = LocalPlane.centredOn(plots.map { it.drawn })
            val drawn = plots.associate { it.place to plane.polygonOf(checkNotNull(it.plotShape)) }
            val places = plots.map { it.place }
            val pairs =
                places
                    .map(drawn::getValue)
                    .pairsNearby()
                    .map { (i, j) -> OverlappingPlots(places[i], places[j]) }
                    .filter { overlap(drawn.getValue(it.one), drawn.getValue(it.other)) }
            return DrawnPlots(plane, plots, drawn, pairs)
        }

        private fun overlap(
            one: Polygon,
            other: Polygon,
        ) = one.envelopeInternal.intersection(other.envelopeInternal).area > DRAWING_ERROR &&
            Overlay.OnGrid.shared(one, other).area > DRAWING_ERROR
    }
}
