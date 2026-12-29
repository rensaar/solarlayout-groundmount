package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.Geometry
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
 * The land that each of the [plots] of a draft has left, while their overlaps
 * are solved one after another. Each step takes only land that 2 plots still
 * share, so no land of the site is lost, also when 3 plots share it (A140). It
 * is measured on the grid, which loses no plot. Only plots that lie near each
 * other are compared: the work grows with those pairs.
 */
internal class LandLeft(
    plots: List<DraftShape>,
) {
    val plane = LocalPlane.centredOn(plots.map { it.drawn })
    val drawn: Map<Int, Polygon> = plots.associate { it.place to plane.polygonOf(checkNotNull(it.plotShape)) }
    private val left: MutableMap<Int, Geometry> = drawn.toMutableMap()

    /** Those that share more than 1 m² as they are drawn (A136), in the file's order. */
    val pairs: List<OverlappingPlots> =
        plots.map { it.place }.let { places ->
            places
                .map(drawn::getValue)
                .pairsNearby()
                .map { (i, j) -> OverlappingPlots(places[i], places[j]) }
                .filter { sharedBy(it) != null }
        }

    /** The land of each plot that lost some, by its place; null for a plot that has none left. */
    val kept: Map<Int, AreaShape?>
        get() =
            left
                .filter { (place, land) -> land !== drawn[place] }
                .mapValues { (_, land) -> plane.areasOf(land).singleOrNull() }

    /** The land that both still have; null up to 1 m². */
    fun sharedBy(pair: OverlappingPlots): Geometry? =
        Overlay.OnGrid
            .shared(left.getValue(pair.one), left.getValue(pair.other))
            .takeIf { it.area > DRAWING_ERROR }

    /** Sets the land of the plot at [place], whatever it shares. */
    fun set(
        place: Int,
        land: Geometry,
    ) {
        left[place] = land
    }

    /**
     * Gives the [land] that the 2 plots share to the first of these [keepers]
     * that can keep it. Returns that one, or null when none can.
     */
    fun give(
        pair: OverlappingPlots,
        land: Geometry,
        keepers: List<Int>,
    ): Int? {
        val rests = restsOf(pair, land)
        val keeper = keepers.firstOrNull(rests::containsKey) ?: return null
        left[pair.without(keeper)] = rests.getValue(keeper)
        return keeper
    }

    /** Those of the 2 that can keep the land that they share now (A138). */
    fun canKeep(pair: OverlappingPlots): List<Int> = sharedBy(pair)?.let { restsOf(pair, it).keys.toList() }.orEmpty()

    /**
     * What is left of the other plot, by each of the 2 that can keep the
     * [land]. A plot is 1 piece, so parts of up to 1 m² are dropped, and a
     * plot that would fall into 2 loses nothing (A138).
     */
    private fun restsOf(
        pair: OverlappingPlots,
        land: Geometry,
    ): Map<Int, Geometry> =
        pair.places
            .associateWith { keeper ->
                polygonsIn(Overlay.OnGrid.without(left.getValue(pair.without(keeper)), land))
                    .filter { it.area > DRAWING_ERROR }
            }.filterValues { it.size <= 1 }
            .mapValues { (_, pieces) -> pieces.singleOrNull() ?: LocalPlane.GEOMETRY.createPolygon() }
}
