package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.Polygon

/**
 * Finds the areas among a file's [shapes] that overlap and make up 1 plot of
 * the [current] revision. The user joined them before, and is not asked again
 * when the same file comes back (A143). Each plot is compared only with the
 * areas near it.
 */
internal class JoinedAgain(
    shapes: List<DraftShape>,
    private val current: SiteRevision,
) {
    private val matching = Matching(current)
    private val before = LandBefore(current, matching.plane)
    private val areas = ShapesByPlace(shapes.filter { it.isDrawnAsArea && it.plotShape != null })

    /** Each of them as a joined plot, with places from [first]. */
    fun plots(first: Int): List<DraftShape> {
        val near = current.plots.associateWith { areas.near(it.shape) }
        val same = near.mapValues { (plot, around) -> around.filter { matching.isSameShape(plot.id, it) }.places }
        val drawnAlone = same.values.flatten().toSet()
        return near
            .filterKeys { same.getValue(it).isEmpty() }
            .mapNotNull { (plot, around) -> joined(plot, around.filter { it.place !in drawnAlone }) }
            .mapIndexed { i, joined -> joined.copy(place = first + i) }
    }

    private fun joined(
        plot: Plot,
        around: List<DraftShape>,
    ): DraftShape? {
        val land = matching.plane.polygonOf(plot.shape)
        val parts = around.map { it to polygonOf(it) }.filter { (_, area) -> land.holdsHalfOf(area) }
        if (!parts.map { it.second }.overlap()) return null
        return joinedAreas(parts.map { it.first }, place = 1)
            .takeIf { matching.isSameShape(plot.id, it) || before.isPlot(plot.id, polygonOf(it)) }
    }

    private fun polygonOf(shape: DraftShape) = matching.plane.polygonOf(checkNotNull(shape.plotShape))

    /** The joined plot may have lost land to another one, and so a part of it too. */
    private fun Polygon.holdsHalfOf(area: Polygon) = Overlay.OnGrid.shared(this, area).area >= area.area * HALF

    private fun List<Polygon>.overlap() =
        pairsNearby().any { (i, j) -> Overlay.OnGrid.shared(this[i], this[j]).area > DRAWING_ERROR }

    private companion object {
        const val HALF = 0.5
    }
}
