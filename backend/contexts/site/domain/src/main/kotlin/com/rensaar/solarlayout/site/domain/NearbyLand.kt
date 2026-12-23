package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import org.locationtech.jts.geom.Geometry
import org.locationtech.jts.geom.prep.PreparedGeometryFactory
import org.locationtech.jts.operation.distance.IndexedFacetDistance

/** The plots with these shapes, and what lies within the [reach] of them. */
internal class NearbyPlots(
    plots: List<AreaShape>,
    reach: Length,
) {
    private val plane = LocalPlane.centredOn(plots)
    private val land = NearbyLand(union(plots.map(plane::polygonOf)), reach)

    /** Whether an obstacle with this [shape] affects a plot: inside, across its edge or within the reach (A73). */
    fun isNear(shape: Shape): Boolean = land.isNear(plane.geometryOf(shape))
}

/** The import's plots, with the largest setback of the [rules] as their reach. Null while the land of none is known. */
internal fun SiteImport.nearbyPlots(rules: SetbackRules): NearbyPlots? =
    shapes
        .filter { it.mark == Mark.PLOT }
        .mapNotNull { it.plotShape }
        .ifEmpty { null }
        ?.let { NearbyPlots(it, rules.largest) }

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
