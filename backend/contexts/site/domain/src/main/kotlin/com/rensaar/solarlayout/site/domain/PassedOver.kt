package com.rensaar.solarlayout.site.domain

/** Why a shape cannot take a mark (A27, Q29, Q56). */
enum class MarkOffCause {
    /** A point is not a plot (A27). */
    POINT_NOT_PLOT,

    /** A line with too few corners for an area is not a plot (A166). */
    TOO_FEW_CORNERS,

    /** Joined points make plots only (Q29). */
    JOINED_NOT_OBSTACLE,

    /** It can only be left out (Q56). */
    ONLY_LEFT_OUT,

    /** It can be an obstacle, but not of the type asked for, such as a point as a road (A71, A102). */
    NOT_THAT_TYPE,
}

/** Shapes that a change of mark passed over: how many, and why they cannot take the mark (A27). */
data class PassedOver(
    val cause: MarkOffCause,
    val count: Int,
)

/** The selected shapes that marking as [mark], of this [kind] if 1 is given, passes over, counted by cause (A27). */
fun SiteImport.passedOver(
    selection: Selection,
    mark: Mark,
    kind: ObstacleKind? = null,
): List<PassedOver> =
    selected(selection)
        .mapNotNull { it.cannotBe(mark, kind) }
        .groupingBy { it }
        .eachCount()
        .toSortedMap()
        .map { (cause, count) -> PassedOver(cause, count) }
