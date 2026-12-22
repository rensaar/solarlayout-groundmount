package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.ViolationCode
import com.rensaar.solarlayout.sharedkernel.Violations
import com.rensaar.solarlayout.sharedkernel.Voltage

/** What the user marks a draft shape as. One that is not marked is left out too. */
enum class Mark { PLOT, OBSTACLE, LEFT_OUT }

/** How sure it is that a draft shape is the same land as a plot or an obstacle of the current revision. */
enum class MatchState {
    /** Its corners are in the same places, so it matched by itself. */
    IDENTICAL,

    /** The system proposes it, and the user must answer. */
    PROPOSED,

    /** The user confirmed it. */
    CONFIRMED,
}

/** The plot or obstacle that a draft shape replaces. */
data class Match(
    val id: LandId,
    val state: MatchState,
)

/** The facts of an obstacle as the user gives them. Each may still be missing in a draft. */
data class ObstacleDescription(
    val kind: ObstacleKind? = null,
    val lineVoltage: Voltage? = null,
    val lineCurrent: LineCurrent? = null,
    val height: Length? = null,
    val width: Length? = null,
    val canopyWidth: Length? = null,
) {
    internal fun check(violations: Violations) {
        if (lineVoltage != null &&
            lineVoltage.volts <= 0
        ) {
            violations.add("obstacle.lineVoltage", ViolationCode.NOT_POSITIVE)
        }
        if (height != null && height.metres < 0) violations.add("obstacle.height", ViolationCode.INVALID)
        if (width != null && width.metres <= 0) violations.add("obstacle.width", ViolationCode.NOT_POSITIVE)
        if (canopyWidth != null && canopyWidth.metres <= 0) {
            violations.add("obstacle.canopyWidth", ViolationCode.NOT_POSITIVE)
        }
    }

    /** A height and a canopy width always have a value, so with the type they had, neither may be left out. */
    internal fun checkComplete(
        starts: DraftFacts,
        violations: Violations,
    ) {
        if (starts.height != null && height == null) violations.add("obstacle.height", ViolationCode.REQUIRED)
        if (starts.canopyWidth != null && canopyWidth == null) {
            violations.add("obstacle.canopyWidth", ViolationCode.REQUIRED)
        }
    }
}

/** 1 of the parts that a boundary crossing itself falls into, with the [area] it has once the user keeps it. */
data class Part(
    val shape: AreaShape,
    val area: Area,
)

/** [this] on a plane centred on it, to measure it. */
private fun AreaShape.onItsPlane() = LocalPlane.centredOn(listOf(this)).polygonOf(this)

internal fun AreaShape.measured() = Area(onItsPlane().area)

/** 1 point, line or area in a draft, from the file or drawn by hand, with what the user said about it. */
data class DraftShape(
    /** Its place in the file's order, from 1. A joined plot comes after the file's shapes. */
    val place: Int,
    val name: String?,
    /** The folders it lies in, from the outermost. */
    val folder: List<String>,
    /** The shape as the draft got it: from the file, from the current revision, or as first drawn. It never changes. */
    val uploaded: Shape,
    /** The area as the file states it. It is shown, and never used. */
    val areaInFile: String? = null,
    /** The places of the points, or of the lines of an outline, that a joined plot was made from. */
    val joinedFrom: List<Int> = emptyList(),
    val repaired: AreaShape? = null,
    val defects: List<Defect> = emptyList(),
    val mark: Mark? = null,
    val type: ObstacleType? = null,
    val height: Length? = null,
    val width: Length? = null,
    val canopyWidth: Length? = null,
    val match: Match? = null,
    val origin: Origin = Origin.FILE,
    /** The shape that the user drew in place of [uploaded], for an obstacle added by hand (A85). */
    val redrawn: Shape? = null,
) {
    /** The shape as it is drawn now, without a repair. */
    val drawn: Shape get() = redrawn ?: uploaded

    /** Whether the draft started with it. It did not with a joined plot, nor with an obstacle added in it. */
    val wasThereAtStart: Boolean get() = joinedFrom.isEmpty() && (origin == Origin.FILE || match != null)

    val shape: Shape get() = repaired ?: drawn

    /** Whether a defect still needs the user: 1 that is open, or whose repair the user undid (Q66). */
    val hasOpenDefect get() = defects.any { it.state.isOpen }

    /** Whether the file draws it as an area, and not as a line or as points that were joined. */
    internal val isDrawnAsArea get() = drawn is AreaShape && joinedFrom.isEmpty()

    /** The shape as an area: a line is the boundary it draws. Null for a point. */
    internal val drawnArea: AreaShape?
        get() =
            when (val drawn = drawn) {
                is AreaShape -> drawn
                is LineShape -> AreaShape(drawn.positions)
                is PointShape -> null
            }

    /** The area this shape stands for, when it can be a plot as it is: closed, and without an open defect. */
    internal val plotShape: AreaShape? get() = (repaired ?: drawnArea)?.takeUnless { hasOpenDefect }

    /** The parts to choose from when the boundary crosses itself, largest first. */
    val parts: List<Part>
        get() = checkedParts.map { Part(it.area, it.area.measured()) }

    private val checkedParts: List<BoundaryCheck.Part>
        get() = if (stateOf(DefectKind.SELF_CROSSING) == null) emptyList() else check(gapClosed = true)?.parts.orEmpty()

    /** What is measured as an area: a shape drawn or marked as one, without an open defect. */
    private val measuredShape: AreaShape? get() = plotShape.takeIf { drawn is AreaShape || mark == Mark.PLOT }

    /** The area that the product measures, without holes, for a shape drawn or marked as an area. */
    val measuredArea: Area? get() = measuredShape?.measured()

    /** The length of the outer boundary, for a shape that has a [measuredArea]. */
    val measuredPerimeter: Length? get() = measuredShape?.let { Length(it.onItsPlane().exteriorRing.length) }

    /** The length of a line that is not marked as a plot (Q64). */
    val measuredLength: Length?
        get() {
            val line = drawn.takeIf { it is LineShape && mark != Mark.PLOT } ?: return null
            return Length(LocalPlane.centredOn(listOf(line)).geometryOf(line).length)
        }

    /**
     * Each obstacle type that this shape can be, with the facts it then
     * takes. None for a shape that cannot be an obstacle.
     */
    val factsTaken: List<FactsTaken>
        get() {
            if (cannotBe(Mark.OBSTACLE) != null) return emptyList()
            return ObstacleKind.entries
                .filter { it.canBe(drawn.form) }
                .map { FactsTaken(it, it.factsTakenAs(drawn.form)) }
        }

    /** The marks it can take (Q56). */
    val marks: List<Mark> get() = Mark.entries.filter { cannotBe(it) == null }

    /** The marks it cannot take, each with why (A27, Q29, Q56). */
    val marksOff: List<MarkOff>
        get() = Mark.entries.mapNotNull { mark -> cannotBe(mark)?.let { MarkOff(mark, it) } }

    /** An open "other" defect, or a hole cut that was undone, leaves the user only to leave it out (Q41, Q44, Q56). */
    val canOnlyBeLeftOut: Boolean
        get() = defects.any { it.state.isOpen && it.kind in ONLY_LEFT_OUT }

    /**
     * Why it may not be marked as [mark], or null when it may. A point is no
     * boundary, joining points makes plots only, and a shape that can only be
     * left out is nothing else (A27, Q29, Q56).
     */
    fun cannotBe(mark: Mark): NotCandidateCause? =
        when {
            mark == Mark.LEFT_OUT -> null
            canOnlyBeLeftOut -> NotCandidateCause.ONLY_LEFT_OUT
            mark == Mark.PLOT && drawn is PointShape -> NotCandidateCause.POINT_NOT_PLOT
            mark == Mark.OBSTACLE && joinedFrom.isNotEmpty() -> NotCandidateCause.JOINED_NOT_OBSTACLE
            else -> null
        }

    /**
     * The shape marked as [mark]. A line is checked as a boundary when it
     * becomes a plot, and otherwise stays as uploaded.
     */
    internal fun markedAs(mark: Mark): DraftShape {
        val marked = copy(mark = mark)
        return when {
            drawn !is LineShape || mark == this.mark -> marked
            mark == Mark.PLOT -> marked.checked(check())
            else -> marked.copy(repaired = null, defects = emptyList())
        }
    }

    /** The shape with what [check] found. */
    internal fun checked(check: BoundaryCheck?): DraftShape {
        if (check == null) return this
        return copy(repaired = check.repaired, defects = check.defects)
    }

    /** Checks the boundary that the shape draws; null for a point. */
    internal fun check(
        gapClosed: Boolean? = null,
        loopsKept: Boolean = false,
    ) = drawnArea?.let { BoundaryCheck(it, gapClosed, loopsKept) }

    internal fun resolved(resolution: Resolution): DraftShape =
        when (resolution) {
            Resolution.CloseWithStraightLine -> {
                refuseUnless(isOpen(DefectKind.GAP), Refusal.NO_SUCH_DEFECT)
                checked(check(gapClosed = true))
            }

            is Resolution.KeepPart -> {
                refuseUnless(isOpen(DefectKind.SELF_CROSSING), Refusal.NO_SUCH_DEFECT)
                val part = checkedParts.getOrNull(resolution.index) ?: throw ChangeRefused(Refusal.NO_SUCH_DEFECT)
                val crossing = defects.first { it.kind == DefectKind.SELF_CROSSING }
                val resolved = defects - crossing + crossing.copy(state = DefectState.RESOLVED)
                copy(repaired = part.area, defects = resolved + listOfNotNull(part.defect))
            }
        }

    /** The shape before [kind] was repaired or resolved, with that defect undone, or open as it was before (A40). */
    internal fun undone(kind: DefectKind): DraftShape {
        refuseUnless(stateOf(kind)?.isOpen == false, Refusal.NO_SUCH_DEFECT)
        return when (kind) {
            DefectKind.GAP -> {
                checked(check(gapClosed = false))
            }

            // Nothing else can be done with it, so it shows as it was uploaded.
            DefectKind.CROSSING_HOLE -> {
                copy(repaired = null, defects = defects.map { it.undoneIf(it.kind == kind) })
            }

            else -> {
                val closedByUser = stateOf(DefectKind.GAP) == DefectState.RESOLVED
                checked(check(gapClosed = true.takeIf { closedByUser }, loopsKept = true))
            }
        }
    }

    private fun isOpen(kind: DefectKind) = stateOf(kind)?.isOpen == true

    private fun stateOf(kind: DefectKind) = defects.firstOrNull { it.kind == kind }?.state

    val isUsed get() = mark == Mark.PLOT || mark == Mark.OBSTACLE

    /** The shape with a name: its own, or the next of the [free] default names for [use]. */
    internal fun named(
        free: FreeNames,
        use: Mark? = mark,
    ): DraftShape {
        if (name != null || use == null || use == Mark.LEFT_OUT) return this
        return copy(name = free.next(use))
    }

    internal fun described(
        name: String,
        obstacle: ObstacleDescription?,
    ): DraftShape {
        refuseUnless(obstacle == null || mark == Mark.OBSTACLE, Refusal.NOT_AN_OBSTACLE)
        val kind = obstacle?.kind
        refuseUnless(kind == null || kind.canBe(drawn.form), Refusal.CANNOT_BE_THAT)
        val starts = kind?.startsAs(drawn.form)
        val violations = Violations()
        val named = copy(name = violations.requiredText("name", name, NAME_MAX))
        obstacle?.check(violations)
        if (kind != null && kind == type?.kind) obstacle.checkComplete(checkNotNull(starts), violations)
        violations.throwIfAny()
        if (obstacle == null) return named
        val hasWidth = kind != null && ObstacleFact.WIDTH in kind.factsTakenAs(drawn.form)
        return named.withFacts(
            DraftFacts(
                type = kind?.let { ObstacleType.of(it, obstacle.lineVoltage, obstacle.lineCurrent) },
                height = starts?.height?.let { obstacle.height ?: it },
                width = obstacle.width.takeIf { hasWidth },
                canopyWidth = starts?.canopyWidth?.let { obstacle.canopyWidth ?: it },
            ),
        )
    }

    companion object {
        const val NAME_MAX = 120
    }
}

/** Why it may not be marked as [mark] and, for an obstacle, be of this [kind], or null when it may (A71, A102). */
internal fun DraftShape.cannotBe(
    mark: Mark,
    kind: ObstacleKind?,
): NotCandidateCause? =
    cannotBe(mark) ?: NotCandidateCause.NOT_THAT_TYPE.takeIf { kind != null && !kind.canBe(drawn.form) }

fun DraftShape.withFacts(facts: DraftFacts) =
    copy(type = facts.type, height = facts.height, width = facts.width, canopyWidth = facts.canopyWidth)

/**
 * The shape as an obstacle of this [kind], or as it is without 1. A new type
 * starts with its own facts (A99).
 */
internal fun DraftShape.ofKind(kind: ObstacleKind?): DraftShape =
    if (kind == null || kind == type?.kind) this else withFacts(kind.startsAs(drawn.form))

/** The obstacle drawn again as [shape]. The facts that it no longer takes are cleared, and new ones start (A99). */
internal fun DraftShape.redrawnAs(shape: Shape): DraftShape {
    val redrawn = copy(redrawn = shape.takeIf { it != uploaded })
    val kind = type?.kind ?: return redrawn
    val starts = kind.startsAs(shape.form)
    return redrawn.withFacts(
        DraftFacts(
            type = type,
            height = starts.height?.let { height ?: it },
            width = width.takeIf { ObstacleFact.WIDTH in kind.factsTakenAs(shape.form) },
            canopyWidth = starts.canopyWidth?.let { canopyWidth ?: it },
        ),
    )
}

private fun Defect.undoneIf(undone: Boolean) = if (undone) copy(state = DefectState.UNDONE) else this

/** The defects that, while open, leave a shape only to be left out (Q41, Q44). */
private val ONLY_LEFT_OUT = setOf(DefectKind.OTHER, DefectKind.CROSSING_HOLE)

/** A [mark] that a draft shape cannot take, with its [cause] (A27, Q29, Q56). */
data class MarkOff(
    val mark: Mark,
    val cause: NotCandidateCause,
)
