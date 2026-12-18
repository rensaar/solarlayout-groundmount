package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import org.locationtech.jts.geom.Envelope
import org.locationtech.jts.geom.Polygon

/**
 * A draft shape that the user can choose as a plot or obstacle, with how
 * alike they are: the [overlap] for an area, or the [distance] for a line or
 * a point. Exactly 1 is known.
 */
data class MatchCandidate(
    val place: Int,
    val overlap: Double? = null,
    val distance: Length? = null,
) {
    init {
        require((overlap == null) != (distance == null)) { "A candidate has an overlap or a distance, not both." }
    }
}

/**
 * How much of its plot or obstacle of the [current] revision each matched
 * shape covers, by the shape's place, for a plot or obstacle that is an area.
 * A shape whose overlap is not known is left out.
 */
fun List<DraftShape>.matchOverlaps(current: SiteRevision): Map<Int, Double> = measured(current, MatchOverlaps::of)

/**
 * How far each matched shape lies from its obstacle of the [current]
 * revision, by the shape's place, for an obstacle that is a line or a point
 * (Q39).
 */
fun List<DraftShape>.matchDistances(current: SiteRevision): Map<Int, Length> =
    measured(current, MatchOverlaps::distanceOf)

private fun <T> List<DraftShape>.measured(
    current: SiteRevision,
    measure: MatchOverlaps.(LandId, DraftShape) -> T?,
): Map<Int, T> {
    val overlaps = MatchOverlaps(current)
    return mapNotNull { shape ->
        shape.match
            ?.id
            ?.takeIf { it in current.landIds }
            ?.let { overlaps.measure(it, shape) }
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
 * How alike a draft shape and a plot or obstacle of the [current] revision
 * are, on the plane that matching uses, as for a proposal. For an area, how
 * much of it the shape covers, from 0 to 1: a plot is compared with the
 * boundary that a shape draws, and an obstacle only with a shape drawn as an
 * area. For a line or a point, how far apart they lie.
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

    /** Null unless the obstacle with this [id] is a line or a point. */
    fun distanceOf(
        id: LandId,
        draft: DraftShape,
    ): Length? =
        current
            .shapeOf(id)
            .takeIf { it !is AreaShape && isOnPlane(draft) }
            ?.let { Length(plane.apart(it, draft.uploaded)) }

    /**
     * The [shapes] that can be what [id] is: for an area, those that share
     * land with it, largest overlap first; for a line or a point, those of
     * the same kind within 10 m, nearest first.
     */
    fun candidates(
        id: LandId,
        shapes: List<DraftShape>,
    ): List<MatchCandidate> {
        val able = shapes.filter { it.canBe(id.mark) }
        val land = landOf(id)
        return when {
            land != null -> able.mapNotNull { areaCandidate(id, it, land) }.sortedByDescending { it.overlap }
            current.shapeOf(id) is AreaShape -> emptyList()
            else -> able.mapNotNull { nearCandidate(id, it) }.sortedBy { it.distance?.metres }
        }
    }

    private fun areaCandidate(
        id: LandId,
        draft: DraftShape,
        land: Polygon,
    ) = areaOf(id, draft, land)
        ?.let { sharedLand(land, it) }
        ?.let { MatchCandidate(draft.place, overlap = fraction(land, it.squareMetres)) }

    private fun nearCandidate(
        id: LandId,
        draft: DraftShape,
    ): MatchCandidate? {
        val shape = current.shapeOf(id)
        if (draft.uploaded::class != shape::class || !isOnPlane(draft)) return null
        return plane
            .apart(shape, draft.uploaded)
            .takeIf { it <= Matching.NEAR }
            ?.let { MatchCandidate(draft.place, distance = Length(it)) }
    }

    private fun landOf(id: LandId): Polygon? =
        (current.shapeOf(id) as? AreaShape)?.let(plane::polygonOf)?.takeIf { it.area > 0 }

    /** The [draft] shape as an area that may share [land], or null. Shapes that lie elsewhere are passed over. */
    private fun areaOf(
        id: LandId,
        draft: DraftShape,
        land: Polygon,
    ): Polygon? {
        val comparable = id is PlotId || draft.uploaded is AreaShape
        if (!comparable || !extentOf(draft).intersects(land.envelopeInternal)) return null
        return draft.markedAs(Mark.PLOT).plotShape?.let(plane::polygonOf)
    }

    private fun extentOf(draft: DraftShape) =
        Envelope().apply { draft.shape.positions.forEach { expandToInclude(plane.pointOf(it)) } }

    /** False for a shape a quarter of the earth away, which has no place on the plane. */
    private fun isOnPlane(draft: DraftShape) = extentOf(draft).diameter.isFinite()

    private fun fraction(
        land: Polygon,
        shared: Double,
    ) = (shared / land.area).coerceIn(0.0, 1.0)
}
