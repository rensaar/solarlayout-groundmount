package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.Polygon
import org.locationtech.jts.index.quadtree.Quadtree
import kotlin.math.min

/**
 * The shapes that are plots so far, found by where they lie. An outline and
 * an area inside it are never both taken (A113), so a shape that [nest]s with
 * 1 of them is not free.
 */
internal class TakenPlots(
    plots: List<Candidate>,
) {
    private val index = Quadtree()

    init {
        plots.forEach(::add)
    }

    fun add(plot: Candidate) {
        plot.polygon?.let { index.insert(plot.extent, it) }
    }

    /** Whether the [candidate] lies inside 1 of the plots, or 1 of them inside it. */
    fun nest(candidate: Candidate): Boolean {
        val drawn = candidate.polygon ?: return false
        return index.query(candidate.extent).any { areNested(it as Polygon, drawn) }
    }
}

/** Whether 1 of these shapes, as a plot, lies inside the other. */
internal fun areNested(
    one: DraftShape,
    other: DraftShape,
    plane: LocalPlane,
) = TakenPlots(listOf(Candidate(other, plane))).nest(Candidate(one, plane))

/** Whether 1 of these areas lies inside the other: at least 95% of the smaller (A43). */
internal fun areNested(
    one: Polygon,
    other: Polygon,
): Boolean {
    val most = min(one.area, other.area) * Enclosure.INSIDE
    return one.envelopeInternal.intersection(other.envelopeInternal).area >= most &&
        sharedSquareMetres(one, other) >= most
}
