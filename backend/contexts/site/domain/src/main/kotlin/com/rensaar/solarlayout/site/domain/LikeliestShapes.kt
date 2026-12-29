package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.Geometry
import org.locationtech.jts.geom.Polygon

/**
 * Takes the likeliest shape for each plot and obstacle of the [current]
 * revision, on the [plane] that matching uses (A106), and adds it to the
 * [matches] by its place. An area must cover at least half of the land (Q65),
 * and a line or a point must lie near (Q39). The [plots] are those taken so
 * far, because no land is in 2 plots (A113).
 *
 * Each plot or obstacle is compared only with the shapes near it, and an
 * overlay is made only where the extents allow half of the land. So it grows
 * with the shapes, and with the corners of those that may match.
 */
internal class LikeliestShapes(
    private val current: SiteRevision,
    private val plane: LocalPlane,
    private val matches: MutableMap<Int, Match>,
    private val plots: TakenPlots,
    private val shapes: Candidates,
) {
    private val lands = mutableMapOf<LandId, Polygon>()
    private val inside = PlotsInside(current, plane)
    private val held = matches.values.map { it.id }.toMutableSet()

    /**
     * Takes a shape for each of the [ids] that has none, plots before
     * obstacles. The largest of the [pieces] is taken only for a plot that no
     * shape covers by half, and only when 1 at the [changed] places is a piece
     * of it (A112).
     */
    fun takeFor(
        ids: List<LandId>,
        pieces: Candidates,
        changed: Set<Int>,
    ) {
        val (plotIds, obstacleIds) = ids.filter { it !in held }.partition { it is PlotId }
        takeLikeliest(plotIds.flatMap { id -> shapes.near(id, 0.0).mapNotNull { areaMatch(id, it) } })
        takeLargestPieces(plotIds.filter { it !in held }, pieces, changed)
        takeLikeliest(obstacleIds.flatMap { id -> shapes.near(id, Matching.NEAR).mapNotNull { obstacleMatch(id, it) } })
    }

    private fun takeLikeliest(found: List<PossibleMatch>) {
        for (match in found.sortedByDescending { it.likeness }) if (isFree(match)) take(match)
    }

    /**
     * A plot is split when areas cover at least half of it together, and none
     * does alone (Q67). The more land a piece shares with it, the earlier it
     * is taken. The pieces left for a plot only get fewer, so 1 look at each
     * plot is enough.
     */
    private fun takeLargestPieces(
        ids: List<LandId>,
        pieces: Candidates,
        changed: Set<Int>,
    ) {
        val found =
            ids
                .associateWith { id -> pieces.near(id, 0.0).mapNotNull { pieceOf(id, it) } }
                .filterValues { of -> of.any { it.candidate.place in changed } }
        val seen = mutableSetOf<LandId>()
        for (piece in found.values.flatten().sortedByDescending { it.likeness }) {
            if (piece.id in seen || !isFree(piece)) continue
            seen += piece.id
            val free = found.getValue(piece.id).filter(::isFree).mapNotNull { it.shared }
            if (free.areHalfOf(landOf(piece.id))) take(piece)
        }
    }

    private fun isFree(match: PossibleMatch) =
        match.id !in held && match.candidate.place !in matches &&
            (match.id !is PlotId || isFreeLand(match.id, match.candidate))

    /** No taken plot is the same land, unless the site has both plots, 1 inside the other (A113, A120). */
    private fun isFreeLand(
        id: PlotId,
        candidate: Candidate,
    ): Boolean {
        val drawn = candidate.polygon ?: return true
        return inside.canBeBoth(id, drawn, plots.nestedWith(candidate)) { outer ->
            shapes.near(outer, 0.0).filter { it.place !in matches && it !== candidate }.mapNotNull { it.polygon }
        }
    }

    private fun take(match: PossibleMatch) {
        held += match.id
        matches[match.candidate.place] = Match(match.id)
        if (match.id is PlotId) plots.add(match.candidate, match.id)
    }

    /** An obstacle takes a shape of its own form: an area by the land they share, a line or a point by its distance. */
    private fun obstacleMatch(
        id: LandId,
        candidate: Candidate,
    ): PossibleMatch? {
        val shape = current.shapeOf(id)
        val drawn = candidate.draft.drawn
        return when {
            shape::class != drawn::class || !candidate.mayBe(Mark.OBSTACLE) -> {
                null
            }

            shape is AreaShape -> {
                areaMatch(id, candidate)
            }

            else -> {
                plane
                    .apart(shape, drawn)
                    .takeIf { it <= Matching.NEAR }
                    ?.let { PossibleMatch(id, candidate, -it) }
            }
        }
    }

    /** The [candidate] as this plot or obstacle; null when it covers less than half of it, or cannot be it (Q56). */
    private fun areaMatch(
        id: LandId,
        candidate: Candidate,
    ): PossibleMatch? {
        val land = landOf(id)
        val half = land.area * ENOUGH
        // Most shapes in a large plot are too small, and their extent tells so without an overlay.
        val mayBe = candidate.extent.intersection(land.envelopeInternal).area >= half && candidate.mayBe(id.mark)
        val drawn = (if (mayBe) candidate.polygon else null) ?: return null
        val shared = sharedSquareMetres(land, drawn)
        return PossibleMatch(id, candidate, shared / (land.area + drawn.area - shared)).takeIf { shared >= half }
    }

    /** The [candidate] as a piece of this plot: an area that shares more than an error of drawing with it (A35). */
    private fun pieceOf(
        id: LandId,
        candidate: Candidate,
    ): PossibleMatch? =
        candidate
            .takeIf { it.draft.uploaded is AreaShape && it.mayBe(Mark.PLOT) }
            ?.polygon
            ?.let { landShared(landOf(id), it) }
            ?.let { PossibleMatch(id, candidate, it.area, it) }

    private fun landOf(id: LandId): Polygon = lands.getOrPut(id) { plane.polygonOf(current.shapeOf(id) as AreaShape) }

    private companion object {
        /** How much of a plot or an obstacle an area must cover to be taken as it. */
        const val ENOUGH = 0.5
    }
}

/**
 * The [candidate] may be the plot or obstacle with this [id]. The higher its
 * [likeness], the likelier: for an area, the land that both cover divided by
 * the land that they cover together. For a piece of a split plot, it is the
 * [shared] land alone.
 */
private class PossibleMatch(
    val id: LandId,
    val candidate: Candidate,
    val likeness: Double,
    val shared: Geometry? = null,
)
