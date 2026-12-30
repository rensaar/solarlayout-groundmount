package com.rensaar.solarlayout.site.application

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.Voltage
import com.rensaar.solarlayout.site.domain.DraftShape
import com.rensaar.solarlayout.site.domain.Mark
import com.rensaar.solarlayout.site.domain.NoticeKind
import com.rensaar.solarlayout.site.domain.ObstacleType
import com.rensaar.solarlayout.site.domain.Origin
import com.rensaar.solarlayout.site.domain.ProblemKind
import com.rensaar.solarlayout.site.domain.Readiness
import com.rensaar.solarlayout.site.domain.ReviewedImport
import com.rensaar.solarlayout.site.domain.SiteImport
import com.rensaar.solarlayout.site.domain.SiteSetback
import com.rensaar.solarlayout.site.domain.VoltageToCheck
import com.rensaar.solarlayout.site.domain.assumedVoltages
import com.rensaar.solarlayout.site.domain.canJoin
import com.rensaar.solarlayout.site.domain.canRedraw
import com.rensaar.solarlayout.site.domain.canRemove
import com.rensaar.solarlayout.site.domain.closingLengths
import com.rensaar.solarlayout.site.domain.isRemoved
import com.rensaar.solarlayout.site.domain.matchDistances
import com.rensaar.solarlayout.site.domain.matchOverlaps
import com.rensaar.solarlayout.site.domain.setbacksOf
import com.rensaar.solarlayout.site.domain.voltagesToCheck

/**
 * What the import finds about some of its shapes, by place: the
 * [voltagesToCheck] of its lines, the [assumedVoltages] of those whose own is
 * not known, the [setbacks], which are [joinable], the [blockers] and the
 * [notices] of its readiness about each (Q29, Q46, Q47), the [overlaps] of its
 * matches with areas and the [distances] of those with lines and points, and
 * the [closingLengths] of plots joined from points. Of its obstacles, also a
 * removed one, it gives the [origins], and which are
 * [redrawable] and [removable] (A81, A85).
 */
data class ShapeFacts(
    val voltagesToCheck: Map<Int, VoltageToCheck>,
    val assumedVoltages: Map<Int, Voltage>,
    val setbacks: Map<Int, SiteSetback>,
    val joinable: Set<Int>,
    val blockers: Map<Int, List<ProblemKind>>,
    val notices: Map<Int, List<NoticeKind>>,
    val overlaps: Map<Int, Double>,
    val distances: Map<Int, Length>,
    val closingLengths: Map<Int, Length>,
    val origins: Map<Int, Origin>,
    val redrawable: Set<Int>,
    val removable: Set<Int>,
    /** What the names stand for by the word list, as a hint (A163). */
    val namedTypes: Map<Int, ObstacleType>,
) {
    /** What the rest of the import can change about the shape at this [place], to compare before with after. */
    internal fun about(place: Int): List<Any?> =
        listOf(
            voltagesToCheck[place],
            setbacks[place],
            place in joinable,
            blockers[place],
            notices[place],
            closingLengths[place],
            origins[place],
            place in redrawable,
            place in removable,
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
 * fact of another shape cannot be missed. How far a shape matches the
 * revision depends on that shape alone, so it is measured only for the shapes
 * that are different. The rest of the time grows with the number of shapes.
 */
internal fun ReviewedImport.changedSince(
    before: ReviewedImport,
    basis: ReviewBasis,
    readiness: Readiness,
): ChangedFacts {
    val then = before.import.factsOf(before.import.shapes, basis, before.readiness(basis), measured = emptyList())
    val shapes = import.shapes
    val now = import.factsOf(shapes, basis, readiness, measured = emptyList())
    val shapesBefore = before.import.shapes.associateBy { it.place }
    val places = shapes.map { it.place }.toSet()
    val different =
        shapes.filter { it != shapesBefore[it.place] || now.about(it.place) != then.about(it.place) }
    return ChangedFacts(
        fromVersion = before.import.version,
        shapes = different,
        facts = import.factsOf(different, basis, readiness),
        takenAway = shapesBefore.keys.filter { it !in places },
    )
}

/**
 * The facts about these [shapes] of the import, with its [readiness]. What
 * their matches have in common is measured for the [measured] ones only.
 */
internal fun SiteImport.factsOf(
    shapes: List<DraftShape>,
    basis: ReviewBasis,
    readiness: Readiness,
    measured: List<DraftShape> = shapes,
): ShapeFacts {
    val places = shapes.map { it.place }.toSet()
    return ShapeFacts(
        voltagesToCheck = shapes.voltagesToCheck(basis.setbacks),
        assumedVoltages = shapes.assumedVoltages(basis.setbacks),
        setbacks = setbacksOf(shapes, basis.setbacks),
        joinable = shapes.filter { canJoin(it) }.map { it.place }.toSet(),
        blockers =
            readiness.blockers.filter { it.place in places }.groupBy({ checkNotNull(it.place) }, { it.kind }),
        notices =
            readiness.notices
                .filter { it.place in places }
                .groupBy({ checkNotNull(it.place) }, { it.kind }),
        overlaps = basis.startedFrom?.let(measured::matchOverlaps).orEmpty(),
        distances = basis.startedFrom?.let(measured::matchDistances).orEmpty(),
        closingLengths = closingLengths(),
        origins =
            shapes
                .filter { it.mark == Mark.OBSTACLE || isRemoved(it) }
                .associate { it.place to it.origin },
        redrawable = shapes.filter { canRedraw(it) }.map { it.place }.toSet(),
        removable = shapes.filter { canRemove(it) }.map { it.place }.toSet(),
        namedTypes =
            shapes.mapNotNull { shape -> basis.suggestions.namedType(shape)?.let { shape.place to it } }.toMap(),
    )
}
