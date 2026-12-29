package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.algorithm.LineIntersector
import org.locationtech.jts.algorithm.RobustLineIntersector
import org.locationtech.jts.geom.Coordinate
import org.locationtech.jts.geom.Envelope
import org.locationtech.jts.geom.LineSegment
import org.locationtech.jts.index.strtree.STRtree
import org.locationtech.jts.algorithm.Area as RingArea

/**
 * A boundary on a plane that may cross itself. Where it does, it falls into
 * parts: following the boundary, each time it returns to a place it has been,
 * what it drew in between is a part of its own. Each cut searches the 2 rings
 * it makes again, so the work is about n log n for each crossing, and more when
 * the boxes around many sides overlap.
 */
internal class CrossedRing(
    corners: List<Coordinate>,
) {
    /** The parts with an area, largest first, each closed. 1 part means that the boundary does not cross itself. */
    val parts: List<List<Coordinate>>

    /** The area of the largest loop: each part but the largest is a loop. A spike is a loop without an area. */
    val largestLoop: Double get() = parts.getOrNull(1)?.let(::areaOf) ?: 0.0

    /** Where the largest loop meets the rest, or the tip of a spike; null when the boundary does not cross itself. */
    val crossing: Coordinate?

    init {
        val open = ArrayDeque(listOf(Piece(withoutRepeats(corners), null)))
        val simple = mutableListOf<Piece>()
        while (open.isNotEmpty()) {
            val piece = open.removeLast()
            val pieces = splitOnce(piece.ring)
            if (pieces == null) simple += piece else open += pieces
        }
        val withArea =
            simple.map { Piece(it.ring + it.ring.first(), it.cutAt) }.filter { areaOf(it.ring) > 0 }
        val largestFirst = withArea.sortedByDescending { areaOf(it.ring) }
        parts = largestFirst.map { it.ring }
        crossing = largestFirst.getOrNull(1)?.cutAt ?: simple.firstNotNullOfOrNull { it.cutAt }
    }

    /** A [ring] that is part of the boundary, and the place where it was last cut from another part. */
    private class Piece(
        val ring: List<Coordinate>,
        val cutAt: Coordinate?,
    )

    /**
     * The 2 rings on either side of the first place where [ring] meets
     * itself, or null when it nowhere does. Each is shorter than [ring], so
     * splitting comes to an end.
     */
    private fun splitOnce(ring: List<Coordinate>): List<Piece>? {
        if (ring.size < TRIANGLE) return null
        val sides = ring.indices.map { LineSegment(ring[it], ring[(it + 1) % ring.size]) }
        val index = STRtree()
        sides.forEachIndexed { i, side -> index.insert(extentOf(side), i) }
        return sides.indices.firstNotNullOfOrNull { i ->
            val later = index.query(extentOf(sides[i])).map { it as Int }.filter { it > i }
            later.sorted().firstNotNullOfOrNull { j -> splitBetween(ring, i to sides[i], j to sides[j]) }
        }
    }

    /** The 2 rings on either side of the place where 2 sides meet, or null when they do not cross. */
    private fun splitBetween(
        ring: List<Coordinate>,
        one: Pair<Int, LineSegment>,
        other: Pair<Int, LineSegment>,
    ): List<Piece>? {
        val (i, side) = one
        val (j, otherSide) = other
        val meeting = RobustLineIntersector()
        meeting.computeIntersection(side.p0, side.p1, otherSide.p0, otherSide.p1)
        val shared =
            when {
                j == i + 1 -> j
                i == 0 && j == ring.lastIndex -> 0
                else -> null
            }
        return when {
            !meeting.hasIntersection() -> {
                null
            }

            shared == null -> {
                val place = meeting.getIntersection(0).copy()
                val between = ring.subList(i + 1, j + 1)
                val around = ring.subList(j + 1, ring.size) + ring.subList(0, i + 1)
                listOf(between, around).map { Piece(withoutRepeats(listOf(place) + it), place) }
            }

            // 2 sides in a row always meet at the corner they share. When they also
            // run back over each other, that corner is the tip of a spike.
            meeting.intersectionNum == LineIntersector.COLLINEAR_INTERSECTION -> {
                listOf(Piece(withoutRepeats(ring.filterIndexed { corner, _ -> corner != shared }), ring[shared]))
            }

            else -> {
                null
            }
        }
    }

    private companion object {
        const val TRIANGLE = 3

        fun areaOf(ring: List<Coordinate>) = RingArea.ofRing(ring.toTypedArray())

        /** The corners without one that the next corner repeats, and without the closing corner. */
        fun withoutRepeats(corners: List<Coordinate>) =
            corners.filterIndexed { i, corner -> !corner.equals2D(corners[(i + 1) % corners.size]) }

        fun extentOf(side: LineSegment) = Envelope(side.p0, side.p1)
    }
}
