package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.Coordinate
import org.locationtech.jts.geom.Envelope
import org.locationtech.jts.geom.Geometry
import org.locationtech.jts.geom.GeometryFactory
import org.locationtech.jts.geom.LinearRing
import org.locationtech.jts.geom.Polygon
import kotlin.math.asinh
import kotlin.math.atan
import kotlin.math.atan2
import kotlin.math.atanh
import kotlin.math.cos
import kotlin.math.cosh
import kotlin.math.hypot
import kotlin.math.sin
import kotlin.math.sinh
import kotlin.math.sqrt
import kotlin.math.tan

/**
 * A flat plane in metres that touches the earth at [centre], on which each
 * area, distance and setback of a site is measured (ADR 041). It is a
 * transverse Mercator projection of the WGS 84 ellipsoid, with a scale of 1
 * along the meridian through its centre: x points east and y north.
 *
 * The formulas are Krüger's series of 1912 to the third power of the
 * flattening, which the IOGP publishes as its method 9807. Within 100 km of
 * the centre they are good to less than 1 mm.
 */
internal class LocalPlane(
    private val centre: Position,
) {
    private val centreNorthing = northing(conformal(centre.latitude), 0.0)

    /** Where [position] lies on the plane. */
    fun pointOf(position: Position): Coordinate {
        val turn = Math.toRadians(position.longitude - centre.longitude)
        val tangent = tan(conformal(position.latitude))
        val along = atan2(tangent, cos(turn))
        val across = asinh(sin(turn) / hypot(tangent, cos(turn)))
        val bend = SERIES.sumOf { (n, size) -> size * cos(n * along) * sinh(n * across) }
        return Coordinate(MERIDIAN_RADIUS * (across + bend), northing(along, across) - centreNorthing)
    }

    /**
     * The position at [point]: a first guess, moved by how far it misses
     * until it hits. Near the centre each move is over 100 times more exact.
     */
    fun positionOf(point: Coordinate): Position {
        var position = centre
        repeat(MOVES) {
            val miss = pointOf(position)
            position =
                Position(
                    shortWay(
                        position.longitude +
                            Math.toDegrees(
                                (point.x - miss.x) / (EQUATOR_RADIUS * cos(Math.toRadians(position.latitude))),
                            ),
                    ),
                    position.latitude + Math.toDegrees((point.y - miss.y) / EQUATOR_RADIUS),
                )
        }
        return position
    }

    /** A boundary on the plane, closed if its last position is not its first. It needs 3 different corners. */
    fun ringOf(boundary: List<Position>): LinearRing {
        val points = boundary.map(::pointOf)
        val closed = if (points.first().equals2D(points.last())) points else points + points.first().copy()
        return GEOMETRY.createLinearRing(closed.toTypedArray())
    }

    /** [shape] on the plane, as a polygon with its holes. */
    fun polygonOf(shape: AreaShape): Polygon =
        GEOMETRY.createPolygon(ringOf(shape.outer), shape.holes.map(::ringOf).toTypedArray())

    /** [shape] on the plane, as a point, a line or a polygon. */
    fun geometryOf(shape: Shape): Geometry =
        when (shape) {
            is PointShape -> GEOMETRY.createPoint(pointOf(shape.position))
            is LineShape -> GEOMETRY.createLineString(shape.positions.map(::pointOf).toTypedArray())
            is AreaShape -> polygonOf(shape)
        }

    /** The areas that make up [geometry], as positions. */
    fun areasOf(geometry: Geometry): List<AreaShape> =
        polygonsIn(geometry).map { polygon ->
            AreaShape(
                positionsOf(polygon.exteriorRing),
                List(polygon.numInteriorRing) { positionsOf(polygon.getInteriorRingN(it)) },
            )
        }

    private fun positionsOf(ring: LinearRing): List<Position> {
        val corners = ring.coordinates.dropLast(1).map(::positionOf)
        return corners + corners.first()
    }

    companion object {
        val GEOMETRY = GeometryFactory()

        private const val EQUATOR_RADIUS = 6_378_137.0
        private const val FLATTENING = 1 / 298.257223563
        private const val N = FLATTENING / (2 - FLATTENING)

        /** The radius of the circle with the length of a meridian. */
        private const val MERIDIAN_RADIUS = EQUATOR_RADIUS / (1 + N) * (1 + N * N / 4 + N * N * N * N / 64)
        private val ECCENTRICITY = sqrt(FLATTENING * (2 - FLATTENING))

        /** Krüger's corrections, each a multiple of the angle and its size. */
        private val SERIES =
            listOf(
                2 to N / 2 - 2 * N * N / 3 + 5 * N * N * N / 16,
                4 to 13 * N * N / 48 - 3 * N * N * N / 5,
                6 to 61 * N * N * N / 240,
            )
        private const val HALF_TURN = 180.0
        private const val FULL_TURN = 360.0
        private const val MOVES = 8

        /** The plane centred on the middle of [shapes]. */
        fun centredOn(shapes: Collection<Shape>): LocalPlane {
            val positions = shapes.flatMap { it.positions }
            val start = positions.first().longitude
            val extent = Envelope()
            // Longitudes from the first position, so that the 180th meridian does not split the land.
            for (it in positions) extent.expandToInclude(shortWay(it.longitude - start), it.latitude)
            val middle = extent.centre()
            return LocalPlane(Position(shortWay(start + middle.x), middle.y))
        }

        /** An angle in degrees as the short way round, from -180 to 180. */
        private fun shortWay(degrees: Double) =
            when {
                degrees > HALF_TURN -> degrees - FULL_TURN
                degrees < -HALF_TURN -> degrees + FULL_TURN
                else -> degrees
            }

        /** How far north a point lies, from its angles [along] the central meridian and [across] it. */
        private fun northing(
            along: Double,
            across: Double,
        ) = MERIDIAN_RADIUS * (along + SERIES.sumOf { (n, size) -> size * sin(n * along) * cosh(n * across) })

        /** The latitude on the sphere that keeps the ellipsoid's angles, in radians. */
        private fun conformal(latitude: Double): Double {
            val sine = sin(Math.toRadians(latitude))
            return atan(sinh(atanh(sine) - ECCENTRICITY * atanh(ECCENTRICITY * sine)))
        }
    }
}

/** The polygons that [geometry] consists of. */
internal fun polygonsIn(geometry: Geometry): List<Polygon> =
    List(geometry.numGeometries, geometry::getGeometryN)
        .filterIsInstance<Polygon>()
        .filterNot { it.isEmpty }
