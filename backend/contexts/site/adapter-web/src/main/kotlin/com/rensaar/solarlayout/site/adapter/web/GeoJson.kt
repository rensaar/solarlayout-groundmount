package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.site.adapter.web.api.Geometry
import com.rensaar.solarlayout.site.adapter.web.api.GeometryType
import com.rensaar.solarlayout.site.domain.AreaShape
import com.rensaar.solarlayout.site.domain.LineShape
import com.rensaar.solarlayout.site.domain.PointShape
import com.rensaar.solarlayout.site.domain.Position
import com.rensaar.solarlayout.site.domain.Shape

// Shapes as GeoJSON geometries, and back: positions in WGS 84, longitude first.

internal fun Position.toGeometry() = Geometry(GeometryType.POINT, coordinates())

/** An area with an open boundary is no polygon, so it is drawn as the lines it has. */
internal fun Shape.toGeometry(): Geometry =
    when (this) {
        is PointShape -> position.toGeometry()
        is LineShape -> Geometry(GeometryType.LINE_STRING, coordinatesOf(positions))
        is AreaShape -> toAreaGeometry()
    }

private fun AreaShape.toAreaGeometry(): Geometry {
    val lines = boundaries.map(::coordinatesOf)
    return when {
        boundaries.all { it.first() == it.last() } -> Geometry(GeometryType.POLYGON, lines)
        holes.isEmpty() -> Geometry(GeometryType.LINE_STRING, lines.single())
        else -> Geometry(GeometryType.MULTI_LINE_STRING, lines)
    }
}

private fun coordinatesOf(positions: List<Position>) = positions.map { it.coordinates() }

private fun Position.coordinates() = listOf(longitude, latitude)

/** The shape that a request draws: a Point, a LineString, or a Polygon with 1 closed ring, also an unfinished 1. */
internal fun Geometry.toShape(): Shape =
    when (type) {
        GeometryType.POINT -> PointShape(positionIn(coordinates))
        GeometryType.LINE_STRING -> LineShape(positionsIn(coordinates))
        GeometryType.POLYGON -> AreaShape(ringIn(coordinates))
        else -> throw invalid("geometry.type")
    }

private fun ringIn(rings: List<Any>): List<Position> {
    val ring = positionsIn(rings.singleOrNull())
    return if (ring.first() == ring.last()) ring else throw invalid(COORDINATES)
}

private fun positionsIn(value: Any?): List<Position> {
    val positions = (value as? List<*>)?.map(::positionIn).orEmpty()
    return positions.ifEmpty { throw invalid(COORDINATES) }
}

/** A height above the ground, the third number, is dropped as it is from a file. */
private fun positionIn(value: Any?): Position {
    val numbers = (value as? List<*>)?.filterIsInstance<Number>().orEmpty().map { it.toDouble() }
    if (numbers.size != (value as? List<*>)?.size || numbers.size !in LONGITUDE_LATITUDE..WITH_HEIGHT) {
        throw invalid(COORDINATES)
    }
    return try {
        Position(numbers[0], numbers[1])
    } catch (e: IllegalArgumentException) {
        throw invalid(COORDINATES).apply { initCause(e) }
    }
}

private const val COORDINATES = "geometry.coordinates"
private const val LONGITUDE_LATITUDE = 2
private const val WITH_HEIGHT = 3
