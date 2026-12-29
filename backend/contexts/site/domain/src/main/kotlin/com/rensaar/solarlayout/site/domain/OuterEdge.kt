package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import org.locationtech.jts.geom.Envelope
import org.locationtech.jts.geom.Geometry
import org.locationtech.jts.geom.LineString
import org.locationtech.jts.geom.Polygon
import org.locationtech.jts.index.strtree.STRtree
import org.locationtech.jts.operation.linemerge.LineMerger
import org.locationtech.jts.operation.overlayng.OverlayNG
import org.locationtech.jts.operation.overlayng.OverlayNGRobust

/**
 * The edge of the [land] and of its holes, to find the part that belongs to 1
 * plot. Its lines are indexed once, so each plot looks only at the lines near
 * it: with m corners in all, finding every part takes about m log m.
 */
internal class OuterEdge(
    land: Geometry,
) {
    private val lines = STRtree()

    init {
        for (ring in polygonsIn(land).flatMap { it.rings }) {
            for ((from, to) in ring.coordinates.asList().zipWithNext()) {
                lines.insert(Envelope(from, to), LocalPlane.GEOMETRY.createLineString(arrayOf(from, to)))
            }
        }
    }

    /** The land within the setback of each of these [plots], from its own part of the edge. */
    fun setbacksOf(plots: List<Pair<Polygon, Length>>): Geometry =
        union(plots.flatMap { (plot, setback) -> partOf(plot).map { it.grown(setback.metres) } })

    /**
     * The part of the edge that lies on the edge of this [plot], as lines that
     * are as long as they can be. Growing each short line by itself, or all of
     * them at once, takes JTS a hundred times as long.
     */
    private fun partOf(plot: Polygon): List<Geometry> {
        val reach = plot.grown(Land.TOUCH, Land.MITRED)
        val near = lines.query(reach.envelopeInternal).filterIsInstance<LineString>()
        if (near.isEmpty()) return emptyList()
        val edges = LocalPlane.GEOMETRY.createMultiLineString(near.toTypedArray())
        val merger = LineMerger()
        merger.add(OverlayNGRobust.overlay(edges, reach, OverlayNG.INTERSECTION))
        return merger.mergedLineStrings.filterIsInstance<LineString>()
    }

    private val Polygon.rings get() = listOf(exteriorRing) + List(numInteriorRing, ::getInteriorRingN)
}
