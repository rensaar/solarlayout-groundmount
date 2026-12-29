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

    /**
     * Widening and narrowing again fills the gaps, and also narrow slots
     * inside 1 plot, which are then cut out again.
     */
    val land: Geometry by lazy {
        val closed = together.grown(Land.JOIN / 2, Land.MITRED).grown(-Land.JOIN / 2, Land.MITRED)
        val filled = overlay.union(listOf(closed, together))
        val slots = polygonsIn(overlay.without(filled, together)).filterNot(::isBetweenPlots)
        overlay.without(filled, overlay.union(slots))
    }

    private fun isBetweenPlots(gap: Polygon) = plots.count { it.isWithinDistance(gap, Land.TOUCH) } > 1
}
