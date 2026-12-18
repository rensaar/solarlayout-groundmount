package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.Envelope
import org.locationtech.jts.geom.Polygon

/** A draft shape that the user can choose as a plot or obstacle, with how much of it the shape covers. */
data class MatchCandidate(
    val place: Int,
    val overlap: Double,
)

/**
 * How much of its plot or obstacle of the [current] revision each matched
 * shape covers, by the shape's place. A shape whose overlap is not known is
 * left out.
 */
fun List<DraftShape>.matchOverlaps(current: SiteRevision): Map<Int, Double> {
    val overlaps = MatchOverlaps(current)
    return mapNotNull { shape ->
        shape.match
            ?.id
            ?.takeIf { it in current.landIds }
            ?.let { overlaps.of(it, shape) }
            ?.let { shape.place to it }
    }.toMap()
}

/**
 * The shapes of the draft that the user can choose as the plot or obstacle
 * with this [id] of the [current] revision (Q24, Q39). Null when the revision
 * has no such plot or obstacle.
 */
fun SiteImport.matchCandidates(
    id: LandId,
    current: SiteRevision,
): List<MatchCandidate>? = if (id in current.landIds) MatchOverlaps(current).candidates(id, shapes) else null

/**
 * How much of a plot or obstacle of the [current] revision a draft shape
 * covers, from 0 to 1, on the plane that matching uses. Both must be areas,
 * as for a proposal: a plot is compared with the boundary that a shape draws,
 * and an obstacle only with a shape drawn as an area.
 */
internal class MatchOverlaps(
    private val current: SiteRevision,
) {
    private val plane = LocalPlane(current.centroid)

    /** Null when the plot or obstacle with this [id] or the [draft] shape has no area to compare. */
    fun of(
        id: LandId,
        draft: DraftShape,
    ): Double? {
        val land = landOf(id) ?: return null
        return areaOf(id, draft, land)?.let { fraction(land, sharedSquareMetres(land, it)) }
    }

    /** The [shapes] that can be what [id] is and share land with it, largest overlap first. */
    fun candidates(
        id: LandId,
        shapes: List<DraftShape>,
    ): List<MatchCandidate> {
        val land = landOf(id) ?: return emptyList()
        return shapes
            .filter { it.canBe(id.mark) }
            .mapNotNull { draft ->
                areaOf(id, draft, land)
                    ?.let { sharedLand(land, it) }
                    ?.let { MatchCandidate(draft.place, fraction(land, it.squareMetres)) }
            }.sortedByDescending { it.overlap }
    }

    private fun landOf(id: LandId): Polygon? =
        (current.shapeOf(id) as? AreaShape)?.let(plane::polygonOf)?.takeIf { it.area > 0 }

    /** The [draft] shape as an area that may share [land], or null. Shapes that lie elsewhere are passed over. */
    private fun areaOf(
        id: LandId,
        draft: DraftShape,
        land: Polygon,
    ): Polygon? {
        val extent = Envelope().apply { draft.shape.positions.forEach { expandToInclude(plane.pointOf(it)) } }
        val comparable = id is PlotId || draft.uploaded is AreaShape
        if (!comparable || !extent.intersects(land.envelopeInternal)) return null
        return draft.markedAs(Mark.PLOT).plotShape?.let(plane::polygonOf)
    }

    private fun fraction(
        land: Polygon,
        shared: Double,
    ) = (shared / land.area).coerceIn(0.0, 1.0)
}
