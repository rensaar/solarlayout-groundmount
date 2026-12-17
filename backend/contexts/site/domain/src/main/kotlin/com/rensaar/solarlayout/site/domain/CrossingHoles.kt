package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.Polygon

/** Holes that cross the [outer] edge of an area on a plane, and what cutting them there does. */
internal class CrossingHoles(
    private val outer: Polygon,
    private val holes: List<Polygon>,
) {
    /** How much of the holes lies outside the outer edge. */
    val outside get() = Area(union(holes).without(outer).area)

    /**
     * The land without the holes, so that its edge follows them. Null when
     * that is not 1 piece of land, or when a hole lies wholly outside.
     */
    val land: Polygon? by lazy {
        val pieces = polygonsIn(outer.without(union(holes))).filter { it.area > LARGEST_LEFTOVER }
        pieces.singleOrNull()?.takeIf { holes.all { hole -> outer.intersects(hole) && !outer.touches(hole) } }
    }

    private companion object {
        /** The largest part that a cut may leave over and that does not count as land, in square metres. */
        const val LARGEST_LEFTOVER = 1.0
    }
}
