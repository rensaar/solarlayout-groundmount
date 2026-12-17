package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.site.adapter.web.api.Geometry
import com.rensaar.solarlayout.site.adapter.web.api.GeometryType
import com.rensaar.solarlayout.site.domain.AreaShape
import com.rensaar.solarlayout.site.domain.LineShape
import com.rensaar.solarlayout.site.domain.PointShape
import com.rensaar.solarlayout.site.domain.Position
import com.rensaar.solarlayout.site.domain.Shape

// Shapes as GeoJSON geometries: positions in WGS 84, longitude first.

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
