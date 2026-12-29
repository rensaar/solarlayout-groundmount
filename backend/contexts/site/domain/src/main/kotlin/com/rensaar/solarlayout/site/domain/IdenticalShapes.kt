package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.Envelope

/**
 * Tells whether a file draws a plot or obstacle of the [current] revision in
 * the same place again, on the [plane] that matching uses (A106).
 */
internal class IdenticalShapes(
    private val current: SiteRevision,
    private val plane: LocalPlane,
) {
    private val samePlaces = SamePlaces(plane)
    private val cleared = mutableMapOf<PlotId, AreaShape>()

    /** Whether the [candidate] has its corners where the plot or obstacle with this [id] has them. */
    fun isSame(
        id: LandId,
        candidate: Candidate,
    ): Boolean {
        val drawn = (if (id is PlotId) candidate.area else candidate.draft.shape) ?: return false
        return areSame(current.shapeOf(id), drawn, candidate) || isClearedOutline(id, drawn, candidate)
    }

    private fun areSame(
        shape: Shape,
        drawn: Shape,
        candidate: Candidate,
    ): Boolean {
        // A repair only takes land away, so a shape that reaches less far than the land is not the same.
        val reach = Envelope(candidate.extent).apply { expandBy(SamePlaces.METRES) }
        return shape.positions.all { reach.contains(plane.pointOf(it)) } && samePlaces.areSame(shape, drawn)
    }

    /**
     * Whether the joined outline [drawn] is this plot, saved before outlines
     * were cleared ([clear]). It may have had a hairline without land.
     */
    private fun isClearedOutline(
        id: LandId,
        drawn: Shape,
        candidate: Candidate,
    ) = id is PlotId &&
        candidate.draft.joinedFrom.isNotEmpty() &&
        areSame(cleared.getOrPut(id) { current.plot(id).shape.clear() }, drawn, candidate)
}
