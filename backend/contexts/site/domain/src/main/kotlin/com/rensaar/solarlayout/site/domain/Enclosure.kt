package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.Envelope
import org.locationtech.jts.geom.Geometry
import org.locationtech.jts.geom.prep.PreparedGeometryFactory
import org.locationtech.jts.geom.util.GeometryFixer
import org.locationtech.jts.index.strtree.STRtree
import org.locationtech.jts.operation.overlayng.OverlayNG
import org.locationtech.jts.operation.overlayng.OverlayNGRobust

/** The land inside an [area] without a defect, to find which shapes lie inside it (A43). */
internal class Enclosure(
    area: AreaShape,
) {
    private val plane = LocalPlane.centredOn(listOf(area))
    private val land = plane.polygonOf(area)
    private val prepared = PreparedGeometryFactory.prepare(land)

    val area = Area(land.area)

    /**
     * Whether [shape] lies inside: a point when it lies in the land, and a
     * line or an area when at least 95% of it does.
     */
    fun holds(shape: Shape): Boolean =
        when (shape) {
            is PointShape -> plane.geometryOf(shape).let { !it.isEmpty && prepared.intersects(it) }
            is LineShape -> holdsLine(plane.geometryOf(shape))
            is AreaShape -> areaOnPlane(shape)?.let(::holdsArea) == true
        }

    private fun holdsArea(other: Geometry): Boolean {
        val most = other.area * INSIDE
        return when {
            other.area == 0.0 || most > land.area -> false
            prepared.contains(other) -> true
            !prepared.intersects(other) -> false
            else -> sharedSquareMetres(land, other) >= most
        }
    }

    /** A line along the edge draws the edge, so it is not inside. */
    private fun holdsLine(line: Geometry): Boolean =
        when {
            !prepared.intersects(line) -> {
                false
            }

            prepared.containsProperly(line) -> {
                true
            }

            else -> {
                val within = lengthIn(line, land)
                within >= line.length * INSIDE && within - lengthIn(line, land.boundary) > LineEnds.TOUCHING
            }
        }

    /** Whether at least 95% of the edge that the [area] draws lies inside, or along the edge of the land (A56). */
    fun holdsEdgeOf(area: AreaShape): Boolean {
        val edge = plane.geometryOf(LineShape(area.outer + area.outer.first()))
        return prepared.covers(edge) || (prepared.intersects(edge) && lengthIn(edge, land) >= edge.length * INSIDE)
    }

    private fun lengthIn(
        line: Geometry,
        other: Geometry,
    ) = OverlayNGRobust.overlay(line, other, OverlayNG.INTERSECTION).length

    /** [shape] on the plane without its loops; null when its boundaries have too few corners to be an area. */
    private fun areaOnPlane(shape: AreaShape): Geometry? {
        if (shape.boundaries.any { it.toSet().size < CORNERS }) return null
        val polygon = plane.polygonOf(shape)
        return if (polygon.isValid) polygon else GeometryFixer.fix(polygon)
    }

    companion object {
        /** How much of a line or an area must lie inside. */
        const val INSIDE = 0.95
        private const val CORNERS = 3
    }
}

/** Draft [shapes], found by where they lie on the earth. */
internal class ShapesByPlace(
    shapes: List<DraftShape>,
) {
    private val start =
        shapes
            .firstOrNull()
            ?.uploaded
            ?.positions
            ?.first()
            ?.longitude ?: 0.0
    private val index = STRtree().apply { shapes.forEach { insert(extentOf(it.shape), it) } }

    /** The shapes that may lie inside [area], in the file's order. */
    fun near(area: AreaShape): List<DraftShape> =
        index.query(extentOf(area)).map { it as DraftShape }.sortedBy { it.place }

    /** In degrees, from the first longitude, so that the 180th meridian does not split the land. */
    private fun extentOf(shape: Shape) =
        Envelope().apply {
            for (it in shape.positions) expandToInclude(LocalPlane.shortWay(it.longitude - start), it.latitude)
        }
}
