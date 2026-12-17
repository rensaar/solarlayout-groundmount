package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import org.locationtech.jts.geom.Coordinate

/**
 * Checks an [uploaded] area, or a line that the user marked as a plot, and
 * repairs what may be repaired without asking. It first closes the boundary,
 * then looks for loops. [gapClosed] is true when the user closed the gap with
 * a straight line, and false when the user undid the repair. [loopsKept] is
 * true when the user undid the removal of small loops.
 */
internal class BoundaryCheck(
    private val uploaded: AreaShape,
    private val gapClosed: Boolean? = null,
    private val loopsKept: Boolean = false,
) {
    private val plane = LocalPlane.centredOn(listOf(uploaded))
    private val drawn: Map<Coordinate, Position> by lazy { uploaded.positions.associateBy(plane::pointOf) }

    /** What is wrong, in the order it was found. */
    val defects: List<Defect>

    /** The area as far as it is repaired; null when nothing was repaired. */
    val repaired: AreaShape?

    /** The parts to choose from when the boundary crosses itself, largest first, each with the holes inside it. */
    val parts: List<AreaShape> by lazy { partsOf(closed()) }

    init {
        val gap = gap()
        when {
            uploaded.boundaries.any { it.toSet().size < CORNERS } -> {
                defects = listOf(OTHER)
                repaired = null
            }

            gap?.state == DefectState.OPEN -> {
                defects = listOf(gap)
                repaired = null
            }

            else -> {
                val (loops, withoutLoops) = checkLoops(closed())
                defects = listOfNotNull(gap, loops)
                repaired = withoutLoops ?: closed().takeIf { gap != null }
            }
        }
    }

    private fun gap(): Defect? {
        val metres = uploaded.boundaries.maxOf { plane.pointOf(it.first()).distance(plane.pointOf(it.last())) }
        val state =
            when (gapClosed) {
                true -> DefectState.RESOLVED
                false -> DefectState.OPEN
                null -> if (metres <= LARGEST_GAP) DefectState.REPAIRED else DefectState.OPEN
            }
        val isClosed = uploaded.boundaries.all { it.first() == it.last() }
        return if (isClosed) null else Defect(DefectKind.GAP, state, gap = Length(metres))
    }

    private fun closed(): AreaShape = AreaShape(closed(uploaded.outer), uploaded.holes.map(::closed))

    private fun closed(boundary: List<Position>) =
        if (boundary.first() == boundary.last()) boundary else boundary + boundary.first()

    /** The defect of a boundary that crosses itself, and the area without its loops when they may be removed. */
    private fun checkLoops(area: AreaShape): Pair<Defect?, AreaShape?> {
        if (plane.polygonOf(area).isValid) return null to null
        val rings = area.boundaries.map { CrossedRing(it.map(plane::pointOf)) }
        val loop = Area(rings.maxOf { it.largestLoop })
        val without = withoutLoops(rings)
        // A large loop in a hole leaves no part to choose, and neither do holes that cross.
        val loopsInHoles = rings.drop(1).any { it.largestLoop > LARGEST_LOOP }
        return when {
            without == null || loopsInHoles -> OTHER to null
            loopsKept || loop.squareMetres > LARGEST_LOOP -> crossing(DefectState.OPEN, loop) to null
            plane.polygonOf(without).isValid -> crossing(DefectState.REPAIRED, loop) to without
            else -> OTHER to null
        }
    }

    private fun crossing(
        state: DefectState,
        loop: Area,
    ) = Defect(DefectKind.SELF_CROSSING, state, loop = loop)

    /** The largest part of each ring; null when a ring has no part with an area. */
    private fun withoutLoops(rings: List<CrossedRing>): AreaShape? {
        val largest = rings.mapNotNull { it.parts.firstOrNull() }.map(::asUploaded)
        return if (largest.size == rings.size) AreaShape(largest.first(), largest.drop(1)) else null
    }

    private fun partsOf(area: AreaShape): List<AreaShape> =
        CrossedRing(area.outer.map(plane::pointOf)).parts.map { part ->
            val outer = AreaShape(asUploaded(part))
            AreaShape(outer.outer, area.holes.filter { plane.polygonOf(outer).covers(plane.ringOf(it)) })
        }

    /** Positions of [corners]. A corner that the file drew keeps its exact position. */
    private fun asUploaded(corners: List<Coordinate>): List<Position> =
        corners.map { drawn[it] ?: plane.positionOf(it) }.let { it.dropLast(1) + it.first() }

    private companion object {
        /** The smallest number of different corners of a boundary. */
        const val CORNERS = 3

        /** The largest gap that is closed without asking, in metres. */
        const val LARGEST_GAP = 100.0

        /** The largest loop that is removed without asking, in square metres. */
        const val LARGEST_LOOP = 1.0

        val OTHER = Defect(DefectKind.OTHER, DefectState.OPEN)
    }
}
