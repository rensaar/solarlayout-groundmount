package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.Geometry
import org.locationtech.jts.geom.Polygon

/** An overlap that is solved as the current revision has it: the [keeper] has this [land] again. */
internal class KeptAgain(
    val pair: OverlappingPlots,
    val land: Geometry,
    val keeper: Int,
)

/**
 * The land that each matched plot of a draft has in the [current] revision. A
 * plot that has the shared land there keeps it again when the overlap is the
 * same, and the user is not asked (A144).
 */
internal class LandOfNow(
    private val plots: DrawnPlots,
    current: SiteRevision,
    private val land: LandLeft,
) {
    private val now: Map<Int, Polygon> =
        plots.plots
            .mapNotNull { shape -> (shape.landId as? PlotId)?.let { shape.place to it } }
            .associate { (place, id) -> place to land.plane.polygonOf(current.plot(id).shape) }

    /** Solves what it can. The plots at the places [answered] have a newer answer from the user. */
    fun keepAgain(answered: Set<Int>): List<KeptAgain> {
        val matched = plots.pairs.filter { now.keys.containsAll(it.places) }
        return takeWhole(matched.filter { pair -> pair.places.none { it in answered } }) + takeShared(matched)
    }

    /**
     * A plot that is drawn with exactly the land that it has now, and land that
     * the plots beside it have now, gets its land of now, corner by corner. So
     * the same file again changes nothing (A143).
     */
    private fun takeWhole(pairs: List<OverlappingPlots>): List<KeptAgain> {
        val beside =
            pairs
                .flatMap { listOf(it.one to it.other, it.other to it.one) }
                .groupBy({ it.first }, { it.second })
        val same = beside.filter { (place, others) -> isDrawnWithLandOf(place, others) }.keys
        val solved =
            pairs
                .filter { pair -> pair.places.any { it in same } }
                .mapNotNull { pair -> land.sharedBy(pair)?.let { keptAgain(pair, it) } }
        for (place in same) land.set(place, now.getValue(place))
        return solved
    }

    private fun isDrawnWithLandOf(
        place: Int,
        others: List<Int>,
    ): Boolean {
        val drawn = land.drawn.getValue(place)
        val plot = now.getValue(place)
        val lost = Overlay.OnGrid.without(drawn, plot)
        if (lost.area <= ROUNDING) return false
        val ofOthers = others.map { Overlay.OnGrid.shared(now.getValue(it), land.drawn.getValue(it)) }
        val different =
            Overlay.OnGrid.without(plot, drawn).area +
                Overlay.OnGrid.without(lost, Overlay.OnGrid.union(ofOthers)).area
        return different <= ROUNDING
    }

    /** The part of the [shared] land that the plot with the most of it has; null when neither has any. */
    private fun keptAgain(
        pair: OverlappingPlots,
        shared: Geometry,
    ): KeptAgain? {
        val keeper = pair.places.maxBy { landOf(it, shared).area }
        return KeptAgain(pair, landOf(keeper, shared), keeper).takeIf { it.land.area > DRAWING_ERROR }
    }

    /**
     * Where 3 plots share land, 1 of them may stay in 1 piece only after
     * another step, so the others are looked at again while that helps.
     */
    private fun takeShared(pairs: List<OverlappingPlots>): List<KeptAgain> {
        val solved = mutableListOf<KeptAgain>()
        var open = pairs.filter { land.sharedBy(it) != null }
        do {
            val before = open.size
            val again = open.associateWith(::takeShared)
            solved += again.values.filterNotNull()
            open = again.filterValues { it == null }.keys.toList()
        } while (open.size in 1..<before)
        return solved
    }

    /** The 1 of the 2 plots that has land now that they share; null when both or neither do. */
    fun holderOf(pair: OverlappingPlots): Int? = land.sharedBy(pair)?.let { holderOf(pair, it) }

    private fun holderOf(
        pair: OverlappingPlots,
        shared: Geometry,
    ): Int? = pair.places.takeIf(now.keys::containsAll)?.singleOrNull { landOf(it, shared).area > DRAWING_ERROR }

    /** Gives a plot again the part of the shared land that it has now, when the other plot has none. */
    private fun takeShared(pair: OverlappingPlots): KeptAgain? =
        land.sharedBy(pair)?.let { shared ->
            holderOf(pair, shared)
                ?.let { KeptAgain(pair, landOf(it, shared).orAll(shared), it) }
                ?.takeIf { now.getValue(pair.without(it.keeper)).endsAt(it.land) }
                ?.takeIf { land.give(pair, it.land, listOf(it.keeper)) != null }
        }

    /** All of the [shared] land when no more than an error of drawing is missing. */
    private fun Geometry.orAll(shared: Geometry) = if (shared.area - area <= DRAWING_ERROR) shared else this

    private fun landOf(
        place: Int,
        shared: Geometry,
    ) = Overlay.OnGrid.shared(now.getValue(place), shared)

    private companion object {
        /** The most land that rounding moves, in square metres. */
        const val ROUNDING = 0.01
    }
}

/**
 * Whether this plot, as it is now, ends at the [land] that it does not have, as
 * when it lost it before. If the 2 plots lay apart, their overlap is new. 2 that
 * only touched look the same as 2 that overlapped, so they count as the same.
 */
private fun Polygon.endsAt(land: Geometry) = Overlay.Exact.lengthIn(land.boundary, grown(Land.TOUCH)) > Land.JOIN
