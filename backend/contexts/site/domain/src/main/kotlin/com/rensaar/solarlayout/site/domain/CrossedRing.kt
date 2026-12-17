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
 * what it drew in between is a part of its own.
 */
internal class CrossedRing(
    corners: List<Coordinate>,
) {
    /** The parts with an area, largest first, each closed. 1 part means that the boundary does not cross itself. */
    val parts: List<List<Coordinate>>

    /** The area of the largest loop: each part but the largest is a loop. A spike is a loop without an area. */
    val largestLoop: Double get() = parts.getOrNull(1)?.let(::areaOf) ?: 0.0

    init {
        val open = ArrayDeque(listOf(withoutRepeats(corners)))
        val simple = mutableListOf<List<Coordinate>>()
        while (open.isNotEmpty()) {
            val ring = open.removeLast()
            val pieces = splitOnce(ring)
            if (pieces == null) simple += ring else open += pieces
        }
        parts = simple.map { it + it.first() }.filter { areaOf(it) > 0 }.sortedByDescending(::areaOf)
    }

    /**
     * The 2 rings on either side of the first place where [ring] meets
     * itself, or null when it nowhere does. Each is shorter than [ring], so
     * splitting comes to an end.
     */
    private fun splitOnce(ring: List<Coordinate>): List<List<Coordinate>>? {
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
    ): List<List<Coordinate>>? {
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
                val place = listOf(meeting.getIntersection(0).copy())
                val between = ring.subList(i + 1, j + 1)
                val around = ring.subList(j + 1, ring.size) + ring.subList(0, i + 1)
                listOf(withoutRepeats(place + between), withoutRepeats(place + around))
            }

            // 2 sides in a row always meet at the corner they share. When they also
            // run back over each other, that corner is the tip of a spike.
            meeting.intersectionNum == LineIntersector.COLLINEAR_INTERSECTION -> {
                listOf(withoutRepeats(ring.filterIndexed { corner, _ -> corner != shared }))
            }

            else -> {
                null
            }
        }
    }

    private companion object {
        const val TRIANGLE = 3

        fun areaOf(ring: List<Coordinate>) = RingArea.ofRing(ring.toTypedArray())

        /** The corners without one that repeats the corner before it, and without the closing corner. */
        fun withoutRepeats(corners: List<Coordinate>) =
            corners.filterIndexed { i, corner -> !corner.equals2D(corners[(i + corners.size - 1) % corners.size]) }

        fun extentOf(side: LineSegment) = Envelope(side.p0, side.p1)
    }
}
