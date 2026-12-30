package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.Geometry
import org.locationtech.jts.geom.util.GeometryFixer
import org.locationtech.jts.precision.MinimumClearance

/**
 * Where edges of 2 plots nearly lie on each other, or the plots touch at 1
 * corner, their outer boundary can pass itself so closely that it crosses
 * itself on another plane, by rounding. It could then not be saved. It is
 * drawn on the grid, which moves its corners by up to 0.1 mm, so the same
 * file still has it (A106).
 *
 * Plots that hang together by 1 corner or a hairline are 1 piece of land
 * (Q72), and the grid would part them. The edge is then drawn a little
 * further out, which makes that place wide enough to stay.
 */
internal fun AreaShape.clear(): AreaShape = checkNotNull(clearOrNull()) { "The land is thinner than the grid" }

/** As [clear], and null when nothing is left on the grid, as of a sliver between 2 plots. */
internal fun AreaShape.clearOrNull(): AreaShape? {
    val plane = LocalPlane.centredOn(listOf(this))
    val drawn = plane.polygonOf(this)
    // The clearance does not count a boundary that touches itself in 1 point, which is not valid.
    if (drawn.isValid && MinimumClearance.getDistance(drawn) > CLEAR) return this
    val sound = if (drawn.isValid) drawn else GeometryFixer.fix(drawn)
    val pieces = onGrid(sound)
    val land = if (pieces.size == 1) pieces else onGrid(sound.grown(OUT, Land.MITRED))
    return land.maxByOrNull { it.area }?.let { plane.areasOf(it).single() }
}

private fun onGrid(land: Geometry) = polygonsIn(Overlay.OnGrid.shared(land, land))

/** Edges and corners of 1 boundary that are this far apart stay so on another plane, in metres. */
private const val CLEAR = 0.00001

/** How far out the edge is drawn, in metres: more than the grid moves it, and 0.2 m² for each km of edge. */
private const val OUT = 0.0002
