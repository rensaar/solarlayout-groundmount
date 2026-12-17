package com.rensaar.solarlayout.site.domain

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
            is LineShape -> other is LineShape && areSamePlaces(one.positions, other.positions, turned = false)
            is PointShape -> other is PointShape && areSamePlaces(one.positions, other.positions, turned = false)
        }

    /** The outer boundaries are the same, and each hole is 1 of the other's. */
    private fun areSameBoundaries(
        one: List<List<Position>>,
        other: List<List<Position>>,
    ) = one.size == other.size &&
        areSamePlaces(one.first(), other.first(), turned = true) &&
        one.drop(1).all { hole -> other.drop(1).any { areSamePlaces(hole, it, turned = true) } }

    /**
     * True when the positions are in the same places, in either direction.
     * When [turned], they are closed boundaries, which may start anywhere.
     */
    private fun areSamePlaces(
        one: List<Position>,
        other: List<Position>,
        turned: Boolean,
    ): Boolean {
        val places = (if (turned) one.dropLast(1) else one).map(plane::pointOf)
        val others = (if (turned) other.dropLast(1) else other).map(plane::pointOf)
        val starts = if (turned) others.indices else 0..0
        return places.size == others.size &&
            listOf(others, others.reversed()).any { way -> starts.any { areSameFrom(places, way, it) } }
    }

    private fun areSameFrom(
        places: List<Coordinate>,
        others: List<Coordinate>,
        start: Int,
    ) = places.indices.all { places[it].distance(others[(start + it) % others.size]) <= METRES }

    companion object {
        /** Corners this close are in the same place, in metres. */
        const val METRES = 0.01
    }
}
