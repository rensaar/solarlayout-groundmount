package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.Geometry
import org.locationtech.jts.geom.Polygon

/**
 * The [plots] with the gaps of up to 1 m between them filled, each step made
 * with the same [overlay]. The outline of the [land] is the outer edge (Q43).
 */
internal class JoinedPlots(
    private val plots: List<Polygon>,
    private val overlay: Overlay,
) {
    /** The land of the plots, without the gaps. */
    val together: Geometry by lazy { overlay.union(plots) }

    /** Widening and narrowing again fills the gaps, and also narrow slots inside 1 plot. */
    private val filled: Geometry by lazy {
        val half = Land.JOINED_UP_TO / 2
        val closed = together.grown(half, Land.MITRED).grown(-half, Land.MITRED)
        overlay.union(listOf(closed, together))
    }

    /** False on rare land, where the overlay gives an outline that crosses itself, with land that no plot has. */
    val isSound get() = filled.isValid

    /** The filled land, with the slots inside 1 plot cut out again. */
    val land: Geometry by lazy {
        val slots = polygonsIn(overlay.without(filled, together)).filterNot(::isBetweenPlots)
        overlay.without(filled, overlay.union(slots))
    }

    private fun isBetweenPlots(gap: Polygon) = plots.count { it.isWithinDistance(gap, Land.TOUCH) } > 1
}
