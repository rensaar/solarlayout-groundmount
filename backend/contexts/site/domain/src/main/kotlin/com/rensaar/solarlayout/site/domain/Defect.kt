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

    /**
     * The user undid the repair, so the defect is open again for that reason
     * (Q66). Each rule about an open defect holds for it too.
     */
    UNDONE,

    /** The user resolved it. */
    RESOLVED,
    ;

    /** True while the user must still resolve it, or leave the shape out. */
    val isOpen get() = this == OPEN || this == UNDONE
}

/** Why a shape has an [DefectKind.OTHER] defect, which leaves the user only to leave it out (Q50, Q51, Q53). */
enum class OtherReason {
    /** A boundary has fewer than 3 different corners, or the outer boundary has fewer than 3 not on 1 line (Q53). */
    TOO_FEW_CORNERS,

    /**
     * A hole crosses the outer edge, and cutting it would divide the land,
     * leave the hole outside or remove the area (A32).
     */
    HOLE_CANNOT_BE_CUT,

    /** A hole's boundary crosses itself with a loop over 1 m², or a ring of the hole has no part with an area (Q51). */
    LOOP_IN_A_HOLE,
}

/**
 * Something wrong with a shape as uploaded: a gap of this [gap], a crossing
 * whose largest loop has this [loop], holes that lie [outside] the outer
 * edge with this much of their area, or an other defect for its [reason],
 * with the [loop] of a hole when that is its cause. A gap and a crossing have
 * a [location]: the middle of the straight line between the ends, and the
 * point where the boundary crosses itself at its largest loop (A66).
 */
data class Defect(
    val kind: DefectKind,
    val state: DefectState,
    val gap: Length? = null,
    val loop: Area? = null,
    val outside: Area? = null,
    val reason: OtherReason? = null,
    val location: Position? = null,
) {
    init {
        require(
            (kind == DefectKind.OTHER) == (reason != null),
        ) { "Only an other defect has a reason, and it always has 1." }
    }

    /** The largest gap that is closed without asking (Q18). Only a gap has it. */
    val gapLimit: Length? get() = if (kind == DefectKind.GAP) Length(BoundaryCheck.LARGEST_GAP) else null

    /**
     * The largest loop that is removed without asking (Q33, Q51). A
     * self-crossing has it, and a loop in a hole when a loop over it is the
     * cause, not a ring without an area.
     */
    val loopLimit: Area?
        get() =
            if (kind == DefectKind.SELF_CROSSING || (reason == OtherReason.LOOP_IN_A_HOLE && loop != null)) {
                Area(BoundaryCheck.LARGEST_LOOP)
            } else {
                null
            }

    internal companion object {
        fun other(
            reason: OtherReason,
            loop: Area? = null,
        ) = Defect(DefectKind.OTHER, DefectState.OPEN, loop = loop, reason = reason)
    }
}

/** How the user resolves an open or undone defect. Leaving the shape out is the other way: [SiteImport.mark]. */
sealed interface Resolution {
    /** Closes a gap of any size with a straight line. */
    data object CloseWithStraightLine : Resolution

    /** Keeps 1 of the parts that a boundary crossing itself falls into, by its place in [DraftShape.parts]. */
    data class KeepPart(
        val index: Int,
    ) : Resolution
}
