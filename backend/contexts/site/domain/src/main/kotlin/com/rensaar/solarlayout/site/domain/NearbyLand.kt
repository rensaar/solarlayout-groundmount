package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import org.locationtech.jts.geom.Geometry
import org.locationtech.jts.geom.prep.PreparedGeometryFactory
import org.locationtech.jts.operation.distance.IndexedFacetDistance

/**
 * The [land] of the plots and what lies within a [reach] of it (A73). Its
 * edges are indexed once, so each shape is compared only with the edges near
 * it: n shapes and m corners take about (n + m) log m, not n times m.
 */
internal class NearbyLand(
    land: Geometry,
    private val reach: Length,
) {
    private val prepared = PreparedGeometryFactory.prepare(land)

    /** Measures to the edges only, so a shape deep inside the land is far from them. */
    private val edges = IndexedFacetDistance(land)

    /** Whether the [shape], on the same plane, lies in the land, crosses its edge or lies within the reach. */
    fun isNear(shape: Geometry): Boolean =
        !shape.isEmpty && (prepared.intersects(shape) || edges.isWithinDistance(shape, reach.metres))
}
