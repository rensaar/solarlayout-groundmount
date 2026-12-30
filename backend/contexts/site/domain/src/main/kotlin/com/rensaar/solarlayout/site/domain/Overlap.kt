package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.Geometry
import org.locationtech.jts.geom.Polygon
import org.locationtech.jts.index.strtree.STRtree

/** What happened to the land that 2 plots of a draft share (Q112, Q113). */
enum class OverlapState {
    /** It stops the confirmation until the user joins the plots, says which one keeps the land, or leaves 1 out. */
    TO_SOLVE,

    /** The import gave a strip to 1 of the plots (Q113). */
    STRIP_FIXED,

    /** 1 of the plots has the land in the current revision, so the import gave it to that plot again (A144). */
    KEPT_AS_NOW,

    /** The user said which plot keeps the land. */
    ANSWERED,
}

/**
 * Land that 2 plots of a draft share, by the [places] of their shapes, the
 * smaller first. The [land] has 1 area for each place where they overlap.
 */
data class Overlap(
    val places: List<Int>,
    val state: OverlapState,
    val land: List<AreaShape>,
    val area: Area,
    /** The plot that keeps the land; null while it is to be solved. */
    val keptBy: Int?,
    /** Those of the 2 that can keep it, because the other one then stays in 1 piece or has no land left (A138). */
    val canKeep: List<Int>,
) {
    internal val isAnswered get() = state == OverlapState.ANSWERED

    internal fun isAnswered(answer: SharedLandAnswer) =
        isAnswered && places.toSet() == answer.places && keptBy == answer.keeper
}

/** The user's answer for 2 plots: the 1 at place [keeper] keeps the land that it shares with the [other]. */
data class SharedLandAnswer(
    val keeper: Int,
    val other: Int,
) {
    internal val places get() = setOf(keeper, other)
}

/**
 * The pairs of these areas whose extents share more than an error of drawing,
 * by their index, in order. An index finds them, so it grows as n log n with
 * the areas and with the pairs that lie near each other.
 */
internal fun List<Polygon>.pairsNearby(): List<Pair<Int, Int>> {
    val index = STRtree()
    forEachIndexed { i, polygon -> index.insert(polygon.envelopeInternal, i) }
    return flatMapIndexed { i, polygon ->
        val extent = polygon.envelopeInternal
        index
            .query(extent)
            .map { it as Int }
            .filter { it > i && extent.intersection(this[it].envelopeInternal).area > DRAWING_ERROR }
            .sorted()
            .map { i to it }
    }
}

/** The land that 2 areas share; null up to 1 m², which is an error of drawing. */
internal fun sharedLand(
    one: Geometry,
    other: Geometry,
): Area? = landShared(one, other)?.let { Area(it.area) }

/** As [sharedLand], as land on the plane. */
internal fun landShared(
    one: Geometry,
    other: Geometry,
): Geometry? = intersectionOf(one, other)?.takeIf { it.area > DRAWING_ERROR }

/** The land that 2 areas share, in square metres, however little. */
internal fun sharedSquareMetres(
    one: Geometry,
    other: Geometry,
): Double = intersectionOf(one, other)?.area ?: 0.0

private fun intersectionOf(
    one: Geometry,
    other: Geometry,
): Geometry? {
    if (!one.envelopeInternal.intersects(other.envelopeInternal)) return null
    return Overlay.Exact.shared(one, other)
}

/** In square metres. */
internal const val DRAWING_ERROR = 1.0
