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
 *
 * The land has the gaps between its [plots] filled, so a piece of its edge may
 * run across a gap. It belongs to the plots at its ends (A129).
 */
internal class OuterEdge(
    land: Geometry,
    plots: Geometry,
) {
    private val lines = STRtree()
    private val acrossGaps = STRtree()

    init {
        for (ring in polygonsIn(land).flatMap { it.rings }) {
            for ((from, to) in ring.coordinates.asList().zipWithNext()) {
                lines.insert(Envelope(from, to), LocalPlane.GEOMETRY.createLineString(arrayOf(from, to)))
            }
        }
        for (piece in merged(land.boundary, plots.grown(Land.MOVED, Land.MITRED), OverlayNG.DIFFERENCE)) {
            acrossGaps.insert(piece.envelopeInternal, piece)
        }
    }

    /** The land within the setback of each of these [plots], from its own part of the edge. */
    fun setbacksOf(plots: List<Pair<Polygon, Length>>): Geometry =
        Overlay.OnGrid.union(plots.flatMap { (plot, setback) -> partOf(plot).map { it.grown(setback.metres) } })

    /**
     * The part of the edge that lies on the edge of this [plot] or ends there,
     * as lines that are as long as they can be. Growing each short line by
     * itself, or all of them at once, takes JTS a hundred times as long.
     */
    private fun partOf(plot: Polygon): List<Geometry> {
        val reach = plot.grown(Land.MOVED, Land.MITRED)
        val near = lines.near(reach)
        if (near.isEmpty()) return emptyList()
        val edges = LocalPlane.GEOMETRY.createMultiLineString(near.toTypedArray())
        return merged(edges, reach, OverlayNG.INTERSECTION) +
            acrossGaps.near(reach).filter { it.isWithinDistance(reach, Land.TOUCH) }
    }

    private fun STRtree.near(shape: Geometry) =
        query(shape.envelopeInternal.apply { expandBy(Land.TOUCH) }).filterIsInstance<LineString>()

    /** The part of the [lines] inside or outside the [area], as lines that are as long as they can be. */
    private fun merged(
        lines: Geometry,
        area: Geometry,
        operation: Int,
    ): List<LineString> {
        val part = OverlayNGRobust.overlay(lines, area, operation)
        return LineMerger().apply { add(part) }.mergedLineStrings.filterIsInstance<LineString>()
    }

    private val Polygon.rings get() = listOf(exteriorRing) + List(numInteriorRing, ::getInteriorRingN)
}
