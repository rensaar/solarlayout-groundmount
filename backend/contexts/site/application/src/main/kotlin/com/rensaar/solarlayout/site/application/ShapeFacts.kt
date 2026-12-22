package com.rensaar.solarlayout.site.application

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.site.domain.DraftShape
import com.rensaar.solarlayout.site.domain.Mark
import com.rensaar.solarlayout.site.domain.NoticeKind
import com.rensaar.solarlayout.site.domain.Origin
import com.rensaar.solarlayout.site.domain.ProblemKind
import com.rensaar.solarlayout.site.domain.Readiness
import com.rensaar.solarlayout.site.domain.SiteImport
import com.rensaar.solarlayout.site.domain.VoltageToCheck
import com.rensaar.solarlayout.site.domain.canJoin
import com.rensaar.solarlayout.site.domain.canRedraw
import com.rensaar.solarlayout.site.domain.closingLengths
import com.rensaar.solarlayout.site.domain.isRemoved
import com.rensaar.solarlayout.site.domain.matchDistances
import com.rensaar.solarlayout.site.domain.matchOverlaps
import com.rensaar.solarlayout.site.domain.voltagesToCheck

/**
 * What the import finds about some of its shapes, by place: the
 * [voltagesToCheck] of its lines, which are [joinable], the [blockers] and the
 * [notices] of its readiness about each (Q29, Q46, Q47) except that it lies
 * inside a plot, which the import gives for each plot, the [overlaps] of its
 * matches with areas and the [distances] of those with lines and points, and
 * the [closingLengths] of plots joined from points. Of its obstacles, also a
 * removed one, it gives the [origins], and which are [redrawable] (A81, A85).
 */
data class ShapeFacts(
    val voltagesToCheck: Map<Int, VoltageToCheck>,
    val joinable: Set<Int>,
    val blockers: Map<Int, List<ProblemKind>>,
    val notices: Map<Int, List<NoticeKind>>,
    val overlaps: Map<Int, Double>,
    val distances: Map<Int, Length>,
    val closingLengths: Map<Int, Length>,
    val origins: Map<Int, Origin>,
    val redrawable: Set<Int>,
) {
    /** What is known about the shape at this [place], to compare with what was known before a change. */
    internal fun about(place: Int): List<Any?> =
        listOf(
            voltagesToCheck[place],
            place in joinable,
            blockers[place],
            notices[place],
            overlaps[place],
            distances[place],
            closingLengths[place],
            origins[place],
            place in redrawable,
        )
}

/**
 * What 1 change made different in a draft at [fromVersion]: the [shapes]
 * whose facts are not as they were, with their [facts] now, and the places
 * [takenAway], which the draft no longer holds after an undone addition.
 */
data class ChangedFacts(
    val fromVersion: Long,
    val shapes: List<DraftShape>,
    val facts: ShapeFacts,
    val takenAway: List<Int>,
)

/**
 * What is different in this import since [before]. It compares each shape
 * instead of naming those that a change touched, so a change that alters a
 * fact of another shape cannot be missed. The time grows with the shapes.
 */
internal fun SiteImport.changedSince(
    before: SiteImport,
    basis: ReviewBasis,
    readiness: Readiness,
): ChangedFacts {
    val then = before.factsOf(before.shapes, basis, before.readiness(basis))
    val now = factsOf(shapes, basis, readiness)
    val shapesBefore = before.shapes.associateBy { it.place }
    val places = shapes.map { it.place }.toSet()
    return ChangedFacts(
        fromVersion = before.version,
        shapes = shapes.filter { it != shapesBefore[it.place] || now.about(it.place) != then.about(it.place) },
        facts = now,
        takenAway = shapesBefore.keys.filter { it !in places },
    )
}

/** The facts about these [shapes] of the import, with its [readiness]. */
internal fun SiteImport.factsOf(
    shapes: List<DraftShape>,
    basis: ReviewBasis,
    readiness: Readiness,
): ShapeFacts {
    val places = shapes.map { it.place }.toSet()
    return ShapeFacts(
        voltagesToCheck = shapes.voltagesToCheck(basis.setbacks),
        joinable = shapes.filter { canJoin(it) }.map { it.place }.toSet(),
        blockers =
            readiness.blockers.filter { it.place in places }.groupBy({ checkNotNull(it.place) }, { it.kind }),
        notices =
            readiness.notices
                .filter { it.place in places && it.kind != NoticeKind.INSIDE_PLOT }
                .groupBy({ checkNotNull(it.place) }, { it.kind }),
        overlaps = basis.startedFrom?.let(shapes::matchOverlaps).orEmpty(),
        distances = basis.startedFrom?.let(shapes::matchDistances).orEmpty(),
        closingLengths = closingLengths(),
        origins =
            shapes
                .filter { it.mark == Mark.OBSTACLE || isRemoved(it) }
                .associate { it.place to it.origin },
        redrawable = shapes.filter { canRedraw(it) }.map { it.place }.toSet(),
    )
}
