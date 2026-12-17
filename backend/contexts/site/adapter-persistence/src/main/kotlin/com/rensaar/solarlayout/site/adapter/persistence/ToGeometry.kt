package com.rensaar.solarlayout.site.adapter.persistence

import com.rensaar.solarlayout.site.domain.AreaShape
import com.rensaar.solarlayout.site.domain.LineShape
import com.rensaar.solarlayout.site.domain.PointShape
import com.rensaar.solarlayout.site.domain.Position
import com.rensaar.solarlayout.site.domain.Shape
import org.locationtech.jts.geom.Coordinate
import org.locationtech.jts.geom.Geometry
import org.locationtech.jts.geom.GeometryFactory
import org.locationtech.jts.geom.Point
import org.locationtech.jts.geom.Polygon
import org.locationtech.jts.geom.PrecisionModel

// From the domain's shapes to the geometry that PostGIS stores. Each position
// keeps every digit, and ToShape.kt gives the shape back as it was.

/** WGS 84, the only coordinate system of the tables (ADR 041). */
private const val WGS_84 = 4326

private val geometry = GeometryFactory(PrecisionModel(), WGS_84)

/** The fewest positions of a ring in PostGIS: 3 corners, and the first again. */
private const val RING_MIN = 4

internal fun Position.toPoint(): Point = geometry.createPoint(toCoordinate())

internal fun Shape.toGeometry(): Geometry =
    when (this) {
        is PointShape -> position.toPoint()
        is LineShape -> path(positions)
        is AreaShape -> if (boundaries.all(::isRing)) toPolygon() else toBoundaryLines()
    }

/** An area whose boundaries are all closed, such as a plot's. */
internal fun AreaShape.toPolygon(): Polygon = geometry.createPolygon(ring(outer), holes.map(::ring).toTypedArray())

private fun AreaShape.toBoundaryLines() = geometry.createGeometryCollection(boundaries.map(::path).toTypedArray())

private fun isRing(boundary: List<Position>) = boundary.size >= RING_MIN && boundary.first() == boundary.last()

private fun ring(boundary: List<Position>) = geometry.createLinearRing(boundary.toCoordinates())

private fun path(positions: List<Position>): Geometry =
    if (positions.size == 1) positions.single().toPoint() else geometry.createLineString(positions.toCoordinates())

private fun List<Position>.toCoordinates() = map { it.toCoordinate() }.toTypedArray()

private fun Position.toCoordinate() = Coordinate(longitude, latitude)
