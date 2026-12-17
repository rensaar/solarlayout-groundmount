package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length

/** What can be wrong with a shape in an uploaded file. */
enum class DefectKind {
    /** The ends of a boundary do not meet. */
    GAP,

    /** A boundary crosses itself, which leaves a loop. */
    SELF_CROSSING,

    /** A hole crosses the outer edge. It is cut there; when the user undoes that, the shape can only be left out. */
    CROSSING_HOLE,

    /** Anything else, such as fewer than 3 different corners. The shape can only be left out. */
    OTHER,
}

/** Whether a defect still needs the user. */
enum class DefectState {
    /** The user must resolve it, or leave the shape out. */
    OPEN,

    /** The system repaired it by itself. The user sees it, and can undo it. */
    REPAIRED,

    /** The user resolved it. */
    RESOLVED,
}

/**
 * Something wrong with a shape as uploaded: a gap of this [gap], a crossing
 * whose largest loop has this [loop], or holes that lie [outside] the outer
 * edge with this much of their area.
 */
data class Defect(
    val kind: DefectKind,
    val state: DefectState,
    val gap: Length? = null,
    val loop: Area? = null,
    val outside: Area? = null,
)

/** How the user resolves an open defect. Leaving the shape out is the other way: [SiteImport.mark]. */
sealed interface Resolution {
    /** Closes a gap of any size with a straight line. */
    data object CloseWithStraightLine : Resolution

    /** Keeps 1 of the parts that a boundary crossing itself falls into, by its place in [DraftShape.parts]. */
    data class KeepPart(
        val index: Int,
    ) : Resolution
}
