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

    /**
     * Whether an obstacle with this [shape] affects a plot: inside, across its
     * edge, within the reach (A73), or within its [ownSetback] if that is
     * larger (A127).
     */
    fun isNear(
        shape: Shape,
        ownSetback: Length? = null,
    ): Boolean = land.isNear(plane.geometryOf(shape), ownSetback)

    /** Whether the edge of this [area] lies in the plots, also when it crosses itself. */
    fun surround(area: AreaShape): Boolean = land.holds(plane.geometryOf(LineShape(area.outer)))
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

    /** Whether the [line], on the same plane, lies in the land. */
    fun holds(line: Geometry): Boolean = prepared.covers(line)

    /** Whether the [shape], on the same plane, lies in the land, crosses its edge or is within reach, or its [own]. */
    fun isNear(
        shape: Geometry,
        own: Length? = null,
    ): Boolean {
        val farthest = maxOf(reach, own ?: reach)
        return !shape.isEmpty && (prepared.intersects(shape) || edges.isWithinDistance(shape, farthest.metres))
    }
}
