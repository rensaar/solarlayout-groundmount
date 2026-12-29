package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.Geometry
import org.locationtech.jts.geom.Polygon

/**
 * Works out where the [plots] of a draft overlap, and what land each of them
 * keeps (Q112, Q113). The user's [answers] come first, in their order. Then a
 * plot keeps again what it has in the [current] revision (A144), and then the
 * strips are fixed. What is left is for the user to solve.
 */
internal class SolvedOverlaps(
    plots: List<DraftShape>,
    answers: List<SharedLandAnswer>,
    current: SiteRevision?,
) {
    private val land = LandLeft(plots)
    private val pairs = land.pairs.associateBy { it.places.toSet() }
    private val found = mutableListOf<Overlap>()

    /**
     * Which of 2 plots can keep the land that they share after the user's
     * answers so far. That is when the next answer counts: before the strips.
     */
    private val canKeep = mutableMapOf<OverlappingPlots, List<Int>>()

    init {
        val answered = answers.filter(::apply).flatMap { it.places }.toSet()
        for (pair in land.pairs - canKeep.keys) canKeep[pair] = land.canKeep(pair)
        if (current != null) {
            for (it in LandOfNow(plots, current, land).keepAgain(answered)) {
                add(it.pair, OverlapState.FIXED, it.land, it.keeper)
            }
        }
        land.pairs.forEach(::fixStrips)
        for (pair in land.pairs) land.sharedBy(pair)?.let { add(pair, OverlapState.TO_SOLVE, it, keptBy = null) }
    }

    /** Those to solve first, and then the largest first. */
    val overlaps: List<Overlap> =
        found.sortedWith(compareBy<Overlap> { it.state }.thenByDescending { it.area.squareMetres })

    /** The land of each plot that lost some, by its place; null for a plot that has none left. */
    val keptLand: Map<Int, AreaShape?> = land.kept

    /** False when the answer does not hold: the 2 do not overlap any more, or the other plot would be cut in 2. */
    private fun apply(answer: SharedLandAnswer): Boolean {
        val pair = pairs[answer.places] ?: return false
        val shared = land.sharedBy(pair)
        val choices = land.canKeep(pair)
        val isKept = shared != null && land.give(pair, shared, listOf(answer.keeper)) != null
        if (isKept) {
            canKeep[pair] = choices
            add(pair, OverlapState.ANSWERED, checkNotNull(shared), answer.keeper)
        }
        return isKept
    }

    /** The larger plot keeps a strip, unless that cuts the smaller one in 2 (Q113, A138, A146). */
    private fun fixStrips(pair: OverlappingPlots) {
        val strips =
            land
                .sharedBy(pair)
                ?.let(::polygonsIn)
                .orEmpty()
                .filter(::isStrip)
        if (strips.sumOf { it.area } <= DRAWING_ERROR) return
        val shared = LocalPlane.GEOMETRY.createMultiPolygon(strips.toTypedArray())
        val largestFirst = pair.places.sortedByDescending { land.drawn.getValue(it).area }
        land.give(pair, shared, largestFirst)?.let { add(pair, OverlapState.FIXED, shared, it) }
    }

    private fun add(
        pair: OverlappingPlots,
        state: OverlapState,
        shared: Geometry,
        keptBy: Int?,
    ) {
        val areas = land.plane.areasOf(shared)
        found += Overlap(pair.places, state, areas, Area(shared.area), keptBy, canKeep.getValue(pair))
    }

    private companion object {
        /** A place this wide on average, in metres, is a strip: its area over half the length of its edge (A135). */
        const val STRIP = 1.0

        fun isStrip(place: Polygon) = place.area <= STRIP * place.length / 2
    }
}
