package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import org.locationtech.jts.geom.Geometry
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
    val lands = current.landIds.toSet()
    return mapNotNull { shape ->
        shape.match
            ?.id
            ?.takeIf { it in lands }
            ?.let { overlaps.measure(it, shape) }
            ?.let { shape.place to it }
    }.toMap()
}

/**
 * The shapes of the draft that the user can choose as the plot or obstacle
 * with this [id] of the [current] revision (Q24, Q39, A38): the largest
 * overlap first for an area, the nearest first for a line or a point. Null
 * when the revision has no such plot or obstacle.
 */
fun SiteImport.matchCandidates(
    id: LandId,
    current: SiteRevision,
): List<MatchCandidate>? = if (id in current.landIds) MatchOverlaps(current).candidates(id, ownShapes) else null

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
        return areaOf(id, Candidate(draft.withSharedLand, plane), land)?.let { shareOf(land, it) }
    }

    /** Null unless the obstacle with this [id] is a line or a point. */
    fun distanceOf(
        id: LandId,
        draft: DraftShape,
    ): Length? =
        current
            .shapeOf(id)
            .takeIf { it !is AreaShape && Candidate(draft, plane).isOnPlane }
            ?.let { Length(plane.apart(it, draft.drawn)) }

    /** Whether the user can choose the [shape] as the plot or obstacle with this [id] (A38). */
    fun canBe(
        id: LandId,
        shape: DraftShape,
    ) = candidates(id, listOf(shape)).isNotEmpty()

    /** The [shapes] that can be the plot or obstacle with this [id], in the order to choose from (A38, Q56). */
    fun candidates(
        id: LandId,
        shapes: List<DraftShape>,
    ): List<MatchCandidate> {
        val able = shapes.filter { it.cannotBe(id.mark) == null }.map { Candidate(it, plane) }
        return if (current.shapeOf(id) is AreaShape) {
            val sharing = landOf(id)?.let { land -> able.mapNotNull { sharing(id, it, land) } }
            sharing.orEmpty().sortedByDescending { it.overlap }
        } else {
            able.mapNotNull { near(id, it) }.sortedBy { it.distance?.metres }
        }
    }

    private fun sharing(
        id: LandId,
        candidate: Candidate,
        land: Polygon,
    ) = areaOf(id, candidate, land)
        ?.let { sharedLand(land, it) }
        ?.let { MatchCandidate(candidate.place, overlap = fraction(land, it.squareMetres)) }

    private fun near(
        id: LandId,
        candidate: Candidate,
    ): MatchCandidate? {
        val shape = current.shapeOf(id)
        val drawn = candidate.draft.drawn
        if (drawn::class != shape::class || !candidate.isOnPlane) return null
        return plane
            .apart(shape, drawn)
            .takeIf { it <= Matching.NEAR }
            ?.let { MatchCandidate(candidate.place, distance = Length(it)) }
    }

    private fun landOf(id: LandId): Polygon? =
        (current.shapeOf(id) as? AreaShape)?.let(plane::polygonOf)?.takeIf { it.area > 0 }

    /** The [candidate] as an area that may share [land], or null. Shapes that lie elsewhere are passed over. */
    private fun areaOf(
        id: LandId,
        candidate: Candidate,
        land: Polygon,
    ): Polygon? {
        val comparable = id is PlotId || candidate.draft.drawn is AreaShape
        if (!comparable || !candidate.extent.intersects(land.envelopeInternal)) return null
        return candidate.polygon
    }
}

/** How much of the [land] this [other] area covers, from 0 to 1. */
internal fun shareOf(
    land: Geometry,
    other: Geometry,
) = fraction(land, sharedSquareMetres(land, other))

private fun fraction(
    land: Geometry,
    shared: Double,
) = (shared / land.area).coerceIn(0.0, 1.0)
