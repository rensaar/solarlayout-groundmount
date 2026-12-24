package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.algorithm.Distance
import org.locationtech.jts.geom.Coordinate

/** Tells whether 2 shapes have their corners in the same places on this [plane], however each was drawn (ADR 041). */
internal class SamePlaces(
    private val plane: LocalPlane,
) {
    fun areSame(
        one: Shape,
        other: Shape,
    ): Boolean =
        when (one) {
            is AreaShape -> other is AreaShape && areSameBoundaries(one.boundaries, other.boundaries)
            is LineShape -> other is LineShape && areSamePlaces(one.positions, other.positions)
            is PointShape -> other is PointShape && areSamePlaces(one.positions, other.positions)
        }

    /** The outer boundaries are the same, and each hole is 1 of the other's. */
    private fun areSameBoundaries(
        one: List<List<Position>>,
        other: List<List<Position>>,
    ) = one.size == other.size &&
        isSameBoundary(one.first(), other.first()) &&
        one.drop(1).all { hole -> other.drop(1).any { isSameBoundary(hole, it) } }

    /** True when the positions are in the same places, in either direction. */
    private fun areSamePlaces(
        one: List<Position>,
        other: List<Position>,
    ): Boolean {
        if (one.size != other.size) return false
        val places = one.map(plane::pointOf)
        val others = other.map(plane::pointOf)
        return listOf(others, others.reversed()).any { way -> places.indices.all { isNear(places[it], way[it]) } }
    }

    /**
     * True when the closed boundaries have the same corners, from any corner
     * and in either direction. A corner that only 1 of them has is no
     * difference when it lies on a straight side of the other (A122).
     */
    private fun isSameBoundary(
        one: List<Position>,
        other: List<Position>,
    ): Boolean {
        val places = one.dropLast(1).map(plane::pointOf)
        val others = other.dropLast(1).map(plane::pointOf)
        if (places.isEmpty() || others.isEmpty()) return false
        // The corner furthest from another one never lies on a straight side, so the other boundary has it too.
        val start = places.indices.maxBy { places[it].distance(places.first()) }
        val walk = places.closedFrom(start)
        return listOf(others, others.reversed()).any { way ->
            way.indices.any { isNear(walk.first(), way[it]) && isSameWalk(walk, way.closedFrom(it)) }
        }
    }

    /** Walks along both boundaries at once, and passes over each corner that lies on a side of the other. */
    private fun isSameWalk(
        one: List<Coordinate>,
        other: List<Coordinate>,
    ): Boolean {
        var i = 1
        var j = 1
        while (i < one.lastIndex || j < other.lastIndex) {
            val areBothInside = i < one.lastIndex && j < other.lastIndex
            when {
                areBothInside && isNear(one[i], other[j]) -> {
                    i++
                    j++
                }

                i < one.lastIndex && isOnSide(one[i], other[j - 1], other[j]) -> {
                    i++
                }

                j < other.lastIndex && isOnSide(other[j], one[i - 1], one[i]) -> {
                    j++
                }

                else -> {
                    return false
                }
            }
        }
        return true
    }

    private fun List<Coordinate>.closedFrom(start: Int) = drop(start) + take(start + 1)

    private fun isNear(
        one: Coordinate,
        other: Coordinate,
    ) = one.distance(other) <= METRES

    private fun isOnSide(
        corner: Coordinate,
        from: Coordinate,
        to: Coordinate,
    ) = Distance.pointToSegment(corner, from, to) <= METRES

    companion object {
        /** Corners this close are in the same place, in metres. */
        const val METRES = 0.01
    }
}
