package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.Geometry
import org.locationtech.jts.geom.Polygon
import org.locationtech.jts.operation.overlayng.OverlayNGRobust

/**
 * Finds the shapes to propose as plots and obstacles of the [current]
 * revision, on the [plane] that matching uses. An area must cover at least
 * half of what it is proposed as, or be the largest piece of a plot that is
 * split (Q65, Q67). A line or a point must lie near (Q39).
 */
internal class Proposals(
    private val current: SiteRevision,
    private val plane: LocalPlane,
) {
    private val lands = mutableMapOf<LandId, Polygon>()

    /**
     * Adds to the [matches], which are identical shapes by place, a proposed
     * 1 for each of the [lands] without 1 that a shape at 1 of the [places]
     * may be: the likest first, and plots before obstacles.
     */
    fun addTo(
        matches: MutableMap<Int, Match>,
        lands: List<LandId>,
        candidates: Candidates,
        places: Set<Int>,
    ) {
        val held = matches.values.map { it.id }.toMutableSet()
        val (plots, obstacles) = lands.filter { it !in held }.partition { it is PlotId }
        for (ids in listOf(plots, obstacles)) {
            val proposals =
                ids
                    .associateWith { id -> candidates.near(id, Matching.NEAR).mapNotNull { proposal(id, it) } }
                    .filterValues { found -> found.any { it.place in places } }
            for (proposal in proposals.values.flatten().sortedByDescending { it.likeness }) {
                if (proposal.place in matches || proposal.id in held) continue
                val free = proposals.getValue(proposal.id).filter { it.place !in matches }
                if (proposal.isEnough || isLargestPiece(proposal, free)) {
                    held += proposal.id
                    matches[proposal.place] = Match(proposal.id, MatchState.PROPOSED)
                }
            }
        }
    }

    /**
     * Whether the [proposal] is 1 of the pieces that its plot was split into:
     * areas that cover at least half of it together (Q67, A35). The [free]
     * proposals are those for the same plot that nothing else has taken, and
     * the likest, which comes first, is the largest piece.
     */
    private fun isLargestPiece(
        proposal: Proposal,
        free: List<Proposal>,
    ): Boolean {
        if (proposal.piece == null) return false
        val pieces = free.mapNotNull { it.piece }
        val half = landOf(proposal.id).area * ENOUGH
        return pieces.sumOf { it.area } >= half && OverlayNGRobust.union(pieces).area >= half
    }

    /** How like the plot or obstacle the candidate is; null when it cannot be it. */
    private fun proposal(
        id: LandId,
        candidate: Candidate,
    ): Proposal? {
        // A shape that cannot be what the land is, such as 1 that can only be left out, is never proposed (Q56).
        if (id.mark !in candidate.draft.marks) return null
        val shape = current.shapeOf(id)
        val uploaded = candidate.draft.uploaded
        return when {
            shape is AreaShape && (id is PlotId || uploaded is AreaShape) -> {
                areaProposal(id, candidate)
            }

            shape is AreaShape || shape::class != uploaded::class || candidate.draft.joinedFrom.isNotEmpty() -> {
                null
            }

            else -> {
                plane
                    .apart(shape, uploaded)
                    .takeIf { it <= Matching.NEAR }
                    ?.let { Proposal(id, candidate.place, -it, isEnough = true) }
            }
        }
    }

    /** Enough when the candidate covers at least half of the land (Q65). */
    private fun areaProposal(
        id: LandId,
        candidate: Candidate,
    ): Proposal? {
        val land = landOf(id)
        val half = land.area * ENOUGH
        val isArea = candidate.draft.uploaded is AreaShape
        // A line adds nothing to the pieces, so 1 too small to be enough is not checked as a boundary.
        val mayBeEnough = isArea || candidate.extent.intersection(land.envelopeInternal).area >= half
        return candidate
            .takeIf { mayBeEnough }
            ?.polygon
            ?.let { landShared(land, it) }
            ?.let { Proposal(id, candidate.place, it.area, it.area >= half, it.takeIf { id is PlotId && isArea }) }
    }

    /** The plot or obstacle with this [id], an area, on the plane. */
    private fun landOf(id: LandId): Polygon = lands.getOrPut(id) { plane.polygonOf(current.shapeOf(id) as AreaShape) }

    private companion object {
        /** How much of a plot or an obstacle an area must cover to be proposed as it. */
        const val ENOUGH = 0.5
    }
}

/**
 * The candidate at [place] may be this plot or obstacle. The higher its
 * [likeness], the likelier. It [isEnough] to be proposed on its own, or it
 * may be a [piece] of a split plot: the land of the plot that it covers.
 */
private class Proposal(
    val id: LandId,
    val place: Int,
    val likeness: Double,
    val isEnough: Boolean,
    val piece: Geometry? = null,
)
