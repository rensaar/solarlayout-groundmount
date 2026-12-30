package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import java.time.Instant

/** Something that a change touched, as it was [before] and as it is [after]. */
data class BeforeAndAfter<T>(
    val before: T,
    val after: T,
) {
    internal fun reversed() = BeforeAndAfter(after, before)

    companion object {
        /** Null when [before] and [after] are the same, so that nothing was touched. */
        internal fun <T> of(
            before: T,
            after: T,
        ) = if (before == after) null else BeforeAndAfter(before, after)
    }
}

/** What was touched as it is after the change, or the value [now] when it was not touched. */
private fun <T> BeforeAndAfter<T>?.afterOr(now: T): T = if (this == null) now else after

/** The boundary of a draft shape as it was checked: repaired or resolved, with its defects. */
data class CheckedBoundary(
    val repaired: AreaShape?,
    val defects: List<Defect>,
)

/** The facts of an obstacle in a draft, where each may be missing. */
data class DraftFacts(
    val type: ObstacleType?,
    val height: Length? = null,
    val width: Length? = null,
    val canopyWidth: Length? = null,
)

/** What a change did to the shape at [place]. What it did not touch is null. */
data class ShapeChange(
    val place: Int,
    val name: BeforeAndAfter<String?>? = null,
    val mark: BeforeAndAfter<Mark?>? = null,
    val facts: BeforeAndAfter<DraftFacts>? = null,
    val boundary: BeforeAndAfter<CheckedBoundary>? = null,
    val match: BeforeAndAfter<Match?>? = null,
    val redrawn: BeforeAndAfter<Shape?>? = null,
    val ownSetback: BeforeAndAfter<Length?>? = null,
) {
    internal fun reversed() =
        ShapeChange(
            place,
            name?.reversed(),
            mark?.reversed(),
            facts?.reversed(),
            boundary?.reversed(),
            match?.reversed(),
            redrawn?.reversed(),
            ownSetback?.reversed(),
        )

    internal companion object {
        fun between(
            before: DraftShape,
            after: DraftShape,
        ): ShapeChange? {
            if (before == after) return null
            return ShapeChange(
                place = before.place,
                name = BeforeAndAfter.of(before.name, after.name),
                mark = BeforeAndAfter.of(before.mark, after.mark),
                facts = BeforeAndAfter.of(before.draftFacts, after.draftFacts),
                boundary = BeforeAndAfter.of(before.checkedBoundary, after.checkedBoundary),
                match = BeforeAndAfter.of(before.match, after.match),
                redrawn = BeforeAndAfter.of(before.redrawn, after.redrawn),
                ownSetback = BeforeAndAfter.of(before.ownSetback, after.ownSetback),
            )
        }
    }
}

/** What is known of it as an obstacle. */
val DraftShape.draftFacts get() = DraftFacts(type, height, width, canopyWidth)

private val DraftShape.checkedBoundary get() = CheckedBoundary(repaired, defects)

private fun DraftShape.after(change: ShapeChange): DraftShape {
    val boundary = change.boundary.afterOr(checkedBoundary)
    return withFacts(change.facts.afterOr(draftFacts)).copy(
        name = change.name.afterOr(name),
        mark = change.mark.afterOr(mark),
        repaired = boundary.repaired,
        defects = boundary.defects,
        match = change.match.afterOr(match),
        redrawn = change.redrawn.afterOr(redrawn),
        ownSetback = change.ownSetback.afterOr(ownSetback),
    )
}

/**
 * 1 action of the user in a draft, with only what it touched, before and
 * after, and never a copy of the draft (A59). Once undone it waits to be
 * redone, until a new change drops it (Q78).
 */
data class DraftChange(
    val action: UserAction,
    /** The shapes that it touched, in the file's order. */
    val shapes: List<ShapeChange>,
    /** The shapes that it added after the others, such as a joined plot or an obstacle added by hand. */
    val added: List<DraftShape>,
    val suggestedOutlines: BeforeAndAfter<List<SuggestedOutline>>?,
    val obstaclesChecked: BeforeAndAfter<Boolean>?,
    val answered: BeforeAndAfter<Set<Question>>?,
    val isUndone: Boolean = false,
    val plotSetback: BeforeAndAfter<Length?>? = null,
    val sharedLandAnswers: BeforeAndAfter<List<SharedLandAnswer>>? = null,
) {
    internal val isEmpty get() = added.isEmpty() && touched.all { it.isEmpty() }

    private val touched get() =
        listOf(
            shapes,
            listOfNotNull(suggestedOutlines, obstaclesChecked, answered, plotSetback, sharedLandAnswers),
        )

    internal companion object {
        /** What [action] changed from the draft [before] to the draft [after]. */
        fun between(
            before: SiteImport,
            after: SiteImport,
            action: UserAction,
        ) = DraftChange(
            action = action,
            shapes = before.shapes.zip(after.shapes).mapNotNull { (was, shape) -> ShapeChange.between(was, shape) },
            added = after.shapes.drop(before.shapes.size),
            suggestedOutlines = BeforeAndAfter.of(before.suggestedOutlines, after.suggestedOutlines),
            obstaclesChecked = BeforeAndAfter.of(before.obstaclesChecked, after.obstaclesChecked),
            answered = BeforeAndAfter.of(before.answered, after.answered),
            plotSetback = BeforeAndAfter.of(before.plotSetback, after.plotSetback),
            sharedLandAnswers = BeforeAndAfter.of(before.sharedLandAnswers, after.sharedLandAnswers),
        )
    }
}

/** The changes with this one after those that are done. An empty one is not kept, and drops nothing (A59). */
internal fun List<DraftChange>.with(change: DraftChange) =
    if (change.isEmpty) this else filterNot { it.isUndone } + change

/** Whether the draft has a change left to undo. */
val SiteImport.canUndo: Boolean get() = changes.any { !it.isUndone }

/** Whether the draft has an undone change to bring back. */
val SiteImport.canRedo: Boolean get() = changes.any { it.isUndone }

/**
 * Whether going back ends the draft without a question: it started from the
 * current revision, and the user has changed nothing. An undone change counts,
 * because Redo can bring it back (A147).
 */
val SiteImport.endsWhenLeft: Boolean get() = isDraft && source.editedFrom != null && changes.isEmpty()

/**
 * Whether what the user did leaves the draft different from how it started.
 * What the import fixed itself is no change of the user's, and neither is one
 * that another change reversed (A157).
 */
val SiteImport.changedByUser: Boolean
    get() {
        val done = changes.filterNot { it.isUndone }
        val added = done.flatMap { it.added }.map { it.place }.toSet()
        val touched = done.flatMap { it.shapes }.map { it.place }.toSet() - added
        val now = shapes.filter { it.place in touched }
        val atStart = done.asReversed().fold(now) { was, change -> was.after(change.shapes.map(ShapeChange::reversed)) }
        return now != atStart ||
            shapes.any { it.place in added && it.isUsed } ||
            plotSetback.differsFromStart(done.mapNotNull { it.plotSetback }) ||
            sharedLandAnswers.differsFromStart(done.mapNotNull { it.sharedLandAnswers })
    }

/** Whether this is no longer what it was before the first of the [changes] to it. */
private fun <T> T.differsFromStart(changes: List<BeforeAndAfter<T>>) =
    changes.isNotEmpty() && changes.first().before != this

/** Reverses the last change that is not undone yet (Q78). */
fun SiteImport.undo(at: Instant): SiteImport {
    refuseClosed()
    val last = changes.indexOfLast { !it.isUndone }
    refuseUnless(last >= 0, Refusal.NOTHING_TO_UNDO)
    val change = changes[last]
    return copy(
        shapes = shapes.dropLast(change.added.size).after(change.shapes.map { it.reversed() }),
        suggestedOutlines = change.suggestedOutlines?.reversed().afterOr(suggestedOutlines),
        obstaclesChecked = change.obstaclesChecked?.reversed().afterOr(obstaclesChecked),
        answered = change.answered?.reversed().afterOr(answered),
        plotSetback = change.plotSetback?.reversed().afterOr(plotSetback),
        sharedLandAnswers = change.sharedLandAnswers?.reversed().afterOr(sharedLandAnswers),
        changes = changes.withUndone(last, true),
        updatedAt = at,
    )
}

/** Brings back the change that was undone last (Q78). */
fun SiteImport.redo(at: Instant): SiteImport {
    refuseClosed()
    val next = changes.indexOfFirst { it.isUndone }
    refuseUnless(next >= 0, Refusal.NOTHING_TO_REDO)
    val change = changes[next]
    return copy(
        shapes = shapes.after(change.shapes) + change.added,
        suggestedOutlines = change.suggestedOutlines.afterOr(suggestedOutlines),
        obstaclesChecked = change.obstaclesChecked.afterOr(obstaclesChecked),
        answered = change.answered.afterOr(answered),
        plotSetback = change.plotSetback.afterOr(plotSetback),
        sharedLandAnswers = change.sharedLandAnswers.afterOr(sharedLandAnswers),
        changes = changes.withUndone(next, false),
        updatedAt = at,
    )
}

private fun List<DraftChange>.withUndone(
    index: Int,
    undone: Boolean,
) = mapIndexed { i, change -> if (i == index) change.copy(isUndone = undone) else change }

private fun List<DraftShape>.after(changed: List<ShapeChange>): List<DraftShape> {
    val byPlace = changed.associateBy { it.place }
    return map { shape -> byPlace[shape.place]?.let { shape.after(it) } ?: shape }
}
