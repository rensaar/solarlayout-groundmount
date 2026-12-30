package com.rensaar.solarlayout.site.domain

/** Why a draft cannot be confirmed yet, with the [place] of the shape it is about, if it is about 1. */
data class Problem(
    val kind: ProblemKind,
    val place: Int? = null,
    /** How large the land is, for [ProblemKind.TOO_MUCH_LAND]. */
    val tooMuchLand: TooMuchLand? = null,
)

enum class ProblemKind {
    OPEN_DEFECT,

    /** The plot shares land with another one, which the user has to solve (Q112). */
    PLOTS_OVERLAP,
    NO_TYPE,
    NO_PLOT,
    OUT_OF_DATE,
    TOO_MUCH_LAND,
}

/** A draft that is not ready, with each [problems] at once. */
class ConfirmationRefused(
    val problems: List<Problem>,
) : RuntimeException("The draft is not ready: ${problems.joinToString { "${it.kind} ${it.place ?: ""}".trim() }}")

/** A change that a draft shape does not allow. A mark that no selected shape can take says why, in [passedOver]. */
class ChangeRefused(
    val reason: Refusal,
    val passedOver: List<PassedOver> = emptyList(),
) : RuntimeException("Refused: $reason")

enum class Refusal {
    /** The draft started from the current revision, so its shapes are fixed. */
    SHAPES_ARE_FIXED,

    /** A plot needs at least 3 points in different places. */
    TOO_FEW_POINTS,

    /**
     * A point cannot be a plot, a joined plot cannot be an obstacle, and a
     * shape that can only be left out takes no other mark (Q56). A form also
     * limits the obstacle types, and the obstacles that a shape can replace.
     */
    CANNOT_BE_THAT,

    /** Only an obstacle has a type and the facts that it takes. */
    NOT_AN_OBSTACLE,

    /** The defect is not there, or is not in a state that this change is for. */
    NO_SUCH_DEFECT,

    /** The shape has no match, or the current revision has no such plot or obstacle. */
    NO_SUCH_MATCH,

    /** The import suggests no outline with this number. */
    NO_SUCH_OUTLINE,

    /** A shape lies inside an outline that is accepted with it, so its land would be there twice (A162). */
    INSIDE_OUTLINE,

    /** The import does not suggest this shape as an obstacle (Q82). */
    NO_SUCH_SUGGESTION,

    /** Obstacles are added and drawn again only in a draft without a file (Q87). */
    IMPORT_FROM_A_FILE,

    /** The shape came from a file, so it is not drawn again (A85), and one of the import's own file is not removed. */
    SHAPE_FROM_A_FILE,

    /** A shape drawn by hand is not valid (A87). */
    SHAPE_NOT_USABLE,

    /** The 2 shapes are not plots that overlap. */
    PLOTS_DO_NOT_OVERLAP,

    /** The other plot would fall into 2 pieces (A138). */
    CANNOT_KEEP_SHARED_LAND,

    /** The user has made no change, or has undone each of them (Q78). */
    NOTHING_TO_UNDO,

    /** Nothing was undone, or the user made a new change after it (Q78). */
    NOTHING_TO_REDO,
}

/** A confirmed or discarded import does not change. */
class ImportClosed(
    id: SiteImportId,
) : RuntimeException("Confirmed or discarded: $id")

/** A draft has no shape at [place]. */
class UnknownShape(
    val place: Int,
) : RuntimeException("No shape at $place")

/** A file without a point, a line or an area makes no draft. */
class NoUsableShape : RuntimeException("The file holds no point, line or area")

internal fun refuseUnless(
    allowed: Boolean,
    reason: Refusal,
) {
    if (!allowed) throw ChangeRefused(reason)
}
