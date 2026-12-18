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
    override val place: Int,
    val overlap: Double? = null,
    val distance: Length? = null,
) : MatchChoice {
    init {
        require((overlap == null) != (distance == null)) { "A candidate has an overlap or a distance, not both." }
    }
}

/** Why a draft shape cannot be chosen as a plot or obstacle (A38). */
enum class NotCandidateCause {
    /**
     * An obstacle drawn as a line or a point takes only a shape of the same
     * kind, and 1 drawn as an area only an area (Q39).
     */
    KIND,

    /** A point is not a plot (A27). */
    POINT_NOT_PLOT,

    /** Joined points make plots only (Q29). */
    JOINED_NOT_OBSTACLE,

    /** It shares no land with the plot or obstacle (Q24, Q39). */
    NO_OVERLAP,

    /** It lies further than the [NotCandidate.limit] from the line or point (Q39). */
    TOO_FAR,

    /** It can only be left out (Q56). */
    ONLY_LEFT_OUT,
}

/**
 * A draft shape that cannot be chosen as a plot or obstacle, with why, and
 * for [NotCandidateCause.TOO_FAR] the limit (A38).
 */
data class NotCandidate(
    override val place: Int,
    val cause: NotCandidateCause,
    val limit: Length? = null,
) : MatchChoice

/** 1 shape of the draft, for choosing a plot or obstacle: a [MatchCandidate] or a [NotCandidate]. */
sealed interface MatchChoice {
    val place: Int
}

/** Every shape of the draft, for choosing a plot or obstacle: the [candidates], and the others with why not (A38). */
data class MatchCandidates(
    val candidates: List<MatchCandidate>,
    val notCandidates: List<NotCandidate>,
)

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
 * with this [id] of the [current] revision (Q24, Q39), and why each other
 * shape cannot be chosen (A38). Null when the revision has no such plot or
 * obstacle.
 */
fun SiteImport.matchCandidates(
    id: LandId,
    current: SiteRevision,
): MatchCandidates? = if (id in current.landIds) MatchOverlaps(current).choices(id, shapes) else null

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
     * Every shape of the draft, for [id], in 1 pass: the candidates, the
     * largest overlap first for an area, the nearest first for a line or a
     * point; and the others with why not, in the file's order, from the same
     * checks in turn (A38, Q56).
     */
    fun choices(
        id: LandId,
        shapes: List<DraftShape>,
    ): MatchCandidates {
        val shape = current.shapeOf(id)
        val land = landOf(id)

        fun choiceOf(draft: DraftShape): MatchChoice {
            fun not(cause: NotCandidateCause) = notCandidate(draft.place, cause)
            cannotBe(id, draft)?.let { return not(it) }
            return when {
                shape is AreaShape && id !is PlotId && draft.uploaded !is AreaShape -> not(NotCandidateCause.KIND)
                shape is AreaShape -> land?.let { areaCandidate(id, draft, it) } ?: not(NotCandidateCause.NO_OVERLAP)
                draft.uploaded::class != shape::class -> not(NotCandidateCause.KIND)
                else -> nearCandidate(id, draft) ?: not(NotCandidateCause.TOO_FAR)
            }
        }
        val all = shapes.map(::choiceOf)
        val candidates = all.filterIsInstance<MatchCandidate>()
        return MatchCandidates(
            if (land !=
                null
            ) {
                candidates.sortedByDescending { it.overlap }
            } else {
                candidates.sortedBy { it.distance?.metres }
            },
            all.filterIsInstance<NotCandidate>(),
        )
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

/** Why the [draft] shape cannot be what [id] is, by its mark alone (Q29, Q56, A27), or null when it can. */
private fun cannotBe(
    id: LandId,
    draft: DraftShape,
): NotCandidateCause? =
    when {
        draft.canOnlyBeLeftOut -> NotCandidateCause.ONLY_LEFT_OUT
        draft.canBe(id.mark) -> null
        id is PlotId -> NotCandidateCause.POINT_NOT_PLOT
        else -> NotCandidateCause.JOINED_NOT_OBSTACLE
    }

/** A shape that is not a candidate; too-far comes with its limit (Q39). */
private fun notCandidate(
    place: Int,
    cause: NotCandidateCause,
) = NotCandidate(place, cause, Length(Matching.NEAR).takeIf { cause == NotCandidateCause.TOO_FAR })
