package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.Geometry
import org.locationtech.jts.geom.Polygon
import org.locationtech.jts.index.strtree.STRtree
import java.util.IdentityHashMap

/**
 * The plots of the [current] revision as a file may draw them with the land
 * that they lost to other plots when an overlap was solved. The same file
 * then finds each plot again, also 1 with another plot inside it (A120, A143).
 */
internal class LandBefore(
    private val current: SiteRevision,
    private val plane: LocalPlane,
) {
    private val plots by lazy { current.plots.associate { it.id to PlotOfNow(it.id, plane.polygonOf(it.shape)) } }
    private val index by lazy {
        STRtree().apply { plots.values.forEach { insert(it.land.envelopeInternal, it) } }
    }
    private val largest = IdentityHashMap<Polygon, Double>()

    /**
     * Whether the land [drawn] is the plot with this [id] and land that other
     * plots have now. The plot must be at least half of it, because the
     * outline of many plots is not the last of them.
     */
    fun isPlot(
        id: PlotId,
        drawn: Polygon,
    ): Boolean {
        val plot = plots.getValue(id).land
        return plot.area >= drawn.area * HALF && plot.isPartOf(drawn) && othersHaveRest(plot, drawn)
    }

    /**
     * The same for a plot that is less than half of the land [drawn], because
     * it gave most of its land to 1 other plot. The file then draws that plot
     * too, with another boundary, so it is 1 of those [found]. Without it, the
     * file joins the 2. An outline of 2 plots looks the same as well, so none
     * of the [others] in the file may draw the plot itself. One as large as
     * [drawn] is the outline again.
     */
    fun isSmallRest(
        id: PlotId,
        drawn: Polygon,
        others: List<Polygon>,
        found: Map<LandId, Polygon>,
    ): Boolean {
        val plot = plots.getValue(id).land
        return plot.area < drawn.area * HALF &&
            plot.area + largestIn(drawn) >= drawn.area - DRAWING_ERROR &&
            plot.isPartOf(drawn) &&
            otherHasRest(plot, drawn, found) &&
            !others.filter { it.area < drawn.area - DRAWING_ERROR }.coverHalfOf(plot)
    }

    /** Whether the land [drawn] covers at least half of a plot other than the 1 with this [id]. */
    fun drawsOther(
        id: PlotId,
        drawn: Polygon,
    ) = near(drawn).any { plot ->
        val half = plot.land.area * HALF
        plot.id != id && plot.extentIn(drawn) >= half && sharedSquareMetres(plot.land, drawn) >= half
    }

    private fun Polygon.isPartOf(drawn: Polygon) = drawn.area > area + DRAWING_ERROR && isIn(drawn)

    private fun othersHaveRest(
        plot: Polygon,
        drawn: Polygon,
    ): Boolean {
        val lost = Overlay.OnGrid.without(drawn, plot)
        return lost.isIn(Overlay.OnGrid.union(near(lost).map { it.land }.filterNot { it.equalsExact(plot) }))
    }

    private fun otherHasRest(
        plot: Polygon,
        drawn: Polygon,
        found: Map<LandId, Polygon>,
    ): Boolean {
        val lost = Overlay.OnGrid.without(drawn, plot)
        return near(lost).any { other ->
            val isDrawnToo = found[other.id]?.let { !drawn.isIn(it) } ?: false
            isDrawnToo && other.land.area >= lost.area - DRAWING_ERROR && lost.isIn(other.land)
        }
    }

    private fun Geometry.isIn(land: Geometry) = Overlay.OnGrid.without(this, land).area <= DRAWING_ERROR

    private fun near(land: Geometry) = index.query(land.envelopeInternal).map { it as PlotOfNow }

    /**
     * The most of the land [drawn] that 1 plot can have, by its area and its
     * extent. Few plots make up that land together with 1 other, so few are
     * laid over it.
     */
    private fun largestIn(drawn: Polygon) =
        largest.getOrPut(drawn) {
            near(drawn).maxOfOrNull { minOf(it.land.area, it.extentIn(drawn)) } ?: 0.0
        }

    private companion object {
        const val HALF = 0.5
    }
}

/** A plot of the current revision with its [land] on the plane. */
private class PlotOfNow(
    val id: PlotId,
    val land: Polygon,
) {
    /** The area of the extent that it has in common with the land [drawn]. */
    fun extentIn(drawn: Polygon) = land.envelopeInternal.intersection(drawn.envelopeInternal).area
}
