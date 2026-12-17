package com.rensaar.solarlayout.site.adapter.persistence

import com.rensaar.solarlayout.site.domain.AreaShape
import com.rensaar.solarlayout.site.domain.LineShape
import com.rensaar.solarlayout.site.domain.PointShape
import com.rensaar.solarlayout.site.domain.Position
import com.rensaar.solarlayout.site.domain.Shape
import org.locationtech.jts.geom.Coordinate
import org.locationtech.jts.geom.Geometry
import org.locationtech.jts.geom.GeometryCollection
import org.locationtech.jts.geom.LineString
import org.locationtech.jts.geom.Point
import org.locationtech.jts.geom.Polygon

// From stored geometry back to the domain's shapes (ToGeometry.kt).

internal fun Point.toPosition() = coordinate.toPosition()

internal fun Geometry.toShape(kind: ShapeKind): Shape =
    when (kind) {
        ShapeKind.POINT -> PointShape(coordinate.toPosition())
        ShapeKind.LINE -> LineShape(positions())
        ShapeKind.AREA -> toArea()
    }

internal fun Geometry.toArea(): AreaShape {
    val boundaries = if (this is Polygon) rings() else (this as GeometryCollection).parts().map { it.positions() }
    return AreaShape(boundaries.first(), boundaries.drop(1))
}

private fun Polygon.rings(): List<List<Position>> {
    val holes = (0 until numInteriorRing).map(::getInteriorRingN)
    return (listOf<LineString>(exteriorRing) + holes).map { it.positions() }
}

private fun GeometryCollection.parts() = (0 until numGeometries).map(::getGeometryN)

private fun Geometry.positions() = coordinates.map { it.toPosition() }

private fun Coordinate.toPosition() = Position(x, y)
