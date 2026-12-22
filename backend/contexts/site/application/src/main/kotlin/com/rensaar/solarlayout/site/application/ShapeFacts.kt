package com.rensaar.solarlayout.site.application

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.site.domain.DraftShape
import com.rensaar.solarlayout.site.domain.Mark
import com.rensaar.solarlayout.site.domain.NoticeKind
import com.rensaar.solarlayout.site.domain.Origin
import com.rensaar.solarlayout.site.domain.ProblemKind
import com.rensaar.solarlayout.site.domain.Readiness
import com.rensaar.solarlayout.site.domain.SiteImport
import com.rensaar.solarlayout.site.domain.SiteRevision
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
)

/** The facts about these [shapes] of the [import]. Call it inside a transaction. */
internal fun SiteStores.factsOf(
    shapes: List<DraftShape>,
    import: SiteImport,
    startedFrom: SiteRevision?,
    readiness: Readiness,
): ShapeFacts {
    val places = shapes.map { it.place }.toSet()
    return ShapeFacts(
        voltagesToCheck = shapes.voltagesToCheck(setbackRules()),
        joinable = shapes.filter { import.canJoin(it) }.map { it.place }.toSet(),
        blockers =
            readiness.blockers.filter { it.place in places }.groupBy({ checkNotNull(it.place) }, { it.kind }),
        notices =
            readiness.notices
                .filter { it.place in places && it.kind != NoticeKind.INSIDE_PLOT }
                .groupBy({ checkNotNull(it.place) }, { it.kind }),
        overlaps = startedFrom?.let(shapes::matchOverlaps).orEmpty(),
        distances = startedFrom?.let(shapes::matchDistances).orEmpty(),
        closingLengths = import.closingLengths(),
        origins =
            shapes
                .filter { it.mark == Mark.OBSTACLE || import.isRemoved(it) }
                .associate { it.place to it.origin },
        redrawable = shapes.filter { import.canRedraw(it) }.map { it.place }.toSet(),
    )
}
