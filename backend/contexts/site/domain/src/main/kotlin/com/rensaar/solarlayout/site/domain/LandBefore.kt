package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.Polygon
import org.locationtech.jts.index.strtree.STRtree

/**
 * The plots of the [current] revision as a file may draw them with the land
 * that they lost to other plots when an overlap was solved. The same file
 * then finds each plot again, also 1 with another plot inside it (A120, A143).
 */
internal class LandBefore(
    private val current: SiteRevision,
    private val plane: LocalPlane,
) {
    private val index by lazy {
        STRtree().apply { current.plots.map { plane.polygonOf(it.shape) }.forEach { insert(it.envelopeInternal, it) } }
    }

    /**
     * Whether the land [drawn] is the plot with this [id] and land that other
     * plots have now. The plot must be at least half of it: the outline of
     * many plots is not the last of them. So a shape is laid over the plots at most twice.
     */
    fun isPlot(
        id: PlotId,
        drawn: Polygon,
    ): Boolean {
        val plot = plane.polygonOf(current.plot(id).shape)
        val isLarger = drawn.area > plot.area + DRAWING_ERROR && plot.area >= drawn.area * HALF
        if (!isLarger || Overlay.OnGrid.without(plot, drawn).area > DRAWING_ERROR) return false
        val lost = Overlay.OnGrid.without(drawn, plot)
        val others = index.query(lost.envelopeInternal).map { it as Polygon }.filterNot { it.equalsExact(plot) }
        return Overlay.OnGrid.without(lost, Overlay.OnGrid.union(others)).area <= DRAWING_ERROR
    }

    private companion object {
        const val HALF = 0.5
    }
}
