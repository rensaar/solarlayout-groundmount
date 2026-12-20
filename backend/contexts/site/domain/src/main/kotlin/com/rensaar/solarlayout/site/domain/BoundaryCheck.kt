package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import org.locationtech.jts.algorithm.MinimumDiameter
import org.locationtech.jts.geom.Coordinate
import org.locationtech.jts.geom.LineSegment

/**
 * Checks an [uploaded] area, or a line that the user marked as a plot, and
 * repairs what may be repaired without asking. It first closes the boundary,
 * then looks for loops, and then for holes that cross the outer edge.
 * [gapClosed] is true when the user closed the gap with a straight line, and
 * false when the user undid that or the repair. [loopsKept] is true when the
 * user undid the removal of small loops. What would be repaired without
 * asking is then undone, and anything larger is open as before (Q66, A40).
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

    /** The parts to choose from when the boundary crosses itself, largest first, each with its own holes. */
    val parts: List<Part> by lazy { partsOf(closed()) }

    init {
        val gap = gap()
        when {
            uploaded.boundaries.any { it.toSet().size < CORNERS } || enclosesNothing() -> {
                defects = listOf(Defect.other(OtherReason.TOO_FEW_CORNERS))
                repaired = null
            }

            gap?.state?.isOpen == true -> {
                defects = listOf(gap)
                repaired = null
            }

            else -> {
                val (found, area) = checkClosed(closed())
                defects = listOfNotNull(gap) + found
                repaired = area ?: closed().takeIf { gap != null }
            }
        }
    }

    /**
     * True when the outer boundary encloses no area: its corners lie on 1
     * line, so it has fewer than 3 corners that are not on 1 line (Q53).
     */
    private fun enclosesNothing(): Boolean {
        val corners = uploaded.outer.map(plane::pointOf).toTypedArray()
        return MinimumDiameter(LocalPlane.GEOMETRY.createMultiPointFromCoords(corners)).length <= FLAT
    }

    private fun gap(): Defect? {
        val ends = uploaded.boundaries.map { LineSegment(plane.pointOf(it.first()), plane.pointOf(it.last())) }
        val widest = ends.maxBy { it.length }
        val metres = widest.length
        val state =
            when (gapClosed) {
                true -> DefectState.RESOLVED
                false -> if (metres <= LARGEST_GAP) DefectState.UNDONE else DefectState.OPEN
                null -> if (metres <= LARGEST_GAP) DefectState.REPAIRED else DefectState.OPEN
            }
        val isClosed = uploaded.boundaries.all { it.first() == it.last() }
        return if (isClosed) {
            null
        } else {
            Defect(DefectKind.GAP, state, gap = Length(metres), location = plane.positionOf(widest.midPoint()))
        }
    }

    private fun closed(): AreaShape = AreaShape(closed(uploaded.outer), uploaded.holes.map(::closed))

    private fun closed(boundary: List<Position>) =
        if (boundary.first() == boundary.last()) boundary else boundary + boundary.first()

    /** A part of an area, with the [defect] of its holes: they were cut, or cannot be. */
    class Part(
        val area: AreaShape,
        val defect: Defect?,
    )

    /** The defects of a closed area, and the area without them when they may be repaired. */
    private fun checkClosed(area: AreaShape): Pair<List<Defect>, AreaShape?> {
        if (plane.polygonOf(area).isValid) return emptyList<Defect>() to null
        val isLooped = area.boundaries.any { !plane.polygonOf(AreaShape(it)).isValid }
        val rings = area.boundaries.map { CrossedRing(it.map(plane::pointOf)) }
        val loop = Area(rings.maxOf { it.largestLoop })
        val place = rings.filter { it.crossing != null }.maxByOrNull { it.largestLoop }?.crossing
        val without = withoutLoops(rings)
        val holeLoop = rings.drop(1).maxOfOrNull { it.largestLoop } ?: 0.0
        return when {
            // A large loop in a hole leaves no part to choose. The defect keeps the loop, which is its cause.
            holeLoop > LARGEST_LOOP -> {
                listOf(Defect.other(OtherReason.LOOP_IN_A_HOLE, Area(holeLoop))) to null
            }

            // So does a ring without a part with an area.
            without == null -> {
                listOf(Defect.other(OtherReason.LOOP_IN_A_HOLE)) to null
            }

            isLooped && loop.squareMetres > LARGEST_LOOP -> {
                listOf(crossing(DefectState.OPEN, loop, place)) to null
            }

            isLooped && loopsKept -> {
                listOf(crossing(DefectState.UNDONE, loop, place)) to null
            }

            else -> {
                val cut = withHolesCut(without)
                val loops = crossing(DefectState.REPAIRED, loop, place).takeIf { isLooped }
                if (cut.defect?.kind ==
                    DefectKind.OTHER
                ) {
                    listOf(cut.defect) to null
                } else {
                    listOfNotNull(loops, cut.defect) to cut.area
                }
            }
        }
    }

    /** [area] with the holes that cross its outer edge cut there. Its boundaries have no loops. */
    private fun withHolesCut(area: AreaShape): Part {
        if (plane.polygonOf(area).isValid) return Part(area, null)
        val (inside, across) = area.holes.partition { plane.polygonOf(AreaShape(area.outer, listOf(it))).isValid }
        val holes = CrossingHoles(plane.polygonOf(AreaShape(area.outer)), across.map { plane.polygonOf(AreaShape(it)) })
        val cut =
            holes.land
                ?.let { AreaShape(asUploaded(it.exteriorRing.coordinates.asList()), inside) }
                ?.takeIf { plane.polygonOf(it).isValid }
        return if (cut == null) {
            Part(area, Defect.other(OtherReason.HOLE_CANNOT_BE_CUT))
        } else {
            Part(cut, Defect(DefectKind.CROSSING_HOLE, DefectState.REPAIRED, outside = holes.outside))
        }
    }

    private fun crossing(
        state: DefectState,
        loop: Area,
        place: Coordinate?,
    ) = Defect(DefectKind.SELF_CROSSING, state, loop = loop, location = place?.let(plane::positionOf))

    /** The largest part of each ring; null when a ring has no part with an area. */
    private fun withoutLoops(rings: List<CrossedRing>): AreaShape? {
        val largest = rings.mapNotNull { it.parts.firstOrNull() }.map(::asUploaded)
        return if (largest.size == rings.size) AreaShape(largest.first(), largest.drop(1)) else null
    }

    private fun partsOf(area: AreaShape): List<Part> {
        val holes = area.holes.mapNotNull { withoutLoops(listOf(CrossedRing(it.map(plane::pointOf)))) }
        return CrossedRing(area.outer.map(plane::pointOf)).parts.map { part ->
            val outer = AreaShape(asUploaded(part))
            val land = plane.polygonOf(outer)
            val own = holes.filter { plane.polygonOf(it).let { hole -> land.intersects(hole) && !land.touches(hole) } }
            withHolesCut(AreaShape(outer.outer, own.map { it.outer }))
        }
    }

    /** Positions of [corners]. A corner that the file drew keeps its exact position. */
    private fun asUploaded(corners: List<Coordinate>): List<Position> =
        corners.map { drawn[it] ?: plane.positionOf(it) }.let { it.dropLast(1) + it.first() }

    companion object {
        /** The smallest number of different corners of a boundary. */
        private const val CORNERS = 3

        /**
         * Corners in a strip this narrow lie on 1 line, in metres: far above
         * rounding, far below the land data (A37).
         */
        private const val FLAT = 0.001

        /** The largest gap that is closed without asking, in metres (Q18). */
        const val LARGEST_GAP = 100.0

        /** The largest loop that is removed without asking, in square metres (Q33). */
        const val LARGEST_LOOP = 1.0
    }
}
