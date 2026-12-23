package com.rensaar.solarlayout.site.domain

import java.time.Instant

/**
 * The user says that the suggested outlines with these [numbers], from 1 for
 * the largest, are the land. They become plots (Q68), and each other one is
 * left out, also when it was accepted before. One that the [words] name as an
 * obstacle keeps its mark, or stays without one (A57).
 *
 * It copies the draft's shapes and looks through all of them for each outline,
 * so it grows with outlines times shapes. A land file has few outlines: the
 * sample files suggest at most 11, and 250 of them took 65 ms.
 */
fun SiteImport.acceptOutlines(
    numbers: Set<Int>,
    words: ObstacleWords,
    names: DefaultNames,
    current: SiteRevision?,
    at: Instant,
): SiteImport =
    changeShapes(at, UserAction.ACCEPT_OUTLINES) {
        refuseUnless(numbers.all { it in 1..suggestedOutlines.size }, Refusal.NO_SUCH_OUTLINE)
        val land = numbers.sorted().map { suggestedOutlines[it - 1] }
        val others = (suggestedOutlines - land.toSet()).filterNot(words::nameObstacle)
        val cleared = others.fold(this) { draft, outline -> draft.copy(shapes = draft.leavingOut(outline)) }
        land.fold(cleared) { draft, outline -> draft.copy(shapes = draft.accepting(outline, names, current)) }.shapes
    }

/**
 * The shapes without this [outline]'s land. One that is not joined yet has no
 * shape, so its parts are left out, but not a part that the user marked. An
 * outline that the user marked as an obstacle stays it.
 */
private fun SiteImport.leavingOut(outline: SuggestedOutline): List<DraftShape> {
    val drawn = draftOf(outline)
    val cleared =
        if (drawn == null) {
            shapes.filter { it.place in outline.places.toSet() && it.mark == null }
        } else {
            listOf(drawn).filter { it.mark != Mark.OBSTACLE }
        }
    return shapes.with(cleared.map { it.markedAs(Mark.LEFT_OUT) })
}

/**
 * The shapes with this [outline] as a plot. It replaces the plots made from
 * its parts or inside it (A58). A joined one becomes 1 shape more, after the
 * file's shapes, and is matched like any other (Q24).
 */
internal fun SiteImport.accepting(
    outline: SuggestedOutline,
    names: DefaultNames,
    current: SiteRevision?,
): List<DraftShape> {
    val known = draftOf(outline)
    if (known?.mark == Mark.PLOT) return shapes
    val shape = known ?: joinedOutline(outline, shapes.size + 1)
    val others = releasingPartsOf(outline).replacing(Enclosure(shapeOf(outline)), shape.place)
    val accepted = shape.markedAs(Mark.PLOT).named(shapes.freeNames(names))
    return when {
        known == null -> copy(shapes = others + accepted).matched(current, accepted.place).shapes
        others == shapes -> shapes.with(accepted)
        else -> copy(shapes = others.with(accepted)).matched(current, accepted.place).shapes
    }
}

/** This shape as no part of the site, and no longer matched. */
internal fun DraftShape.leftOut() = markedAs(Mark.LEFT_OUT).copy(match = null)

/** Each plot inside [land] except the 1 at [place] is left out. The parts of an outline always lie inside it. */
internal fun List<DraftShape>.replacing(
    land: Enclosure,
    place: Int,
): List<DraftShape> =
    map { shape ->
        val isReplaced = shape.mark == Mark.PLOT && shape.place != place && land.holds(shape.shape)
        if (isReplaced) shape.leftOut() else shape
    }

/**
 * The shapes where no part of a joined [outline] is matched any more, so that
 * the outline can be matched in their place. An obstacle keeps its match.
 */
internal fun SiteImport.releasingPartsOf(outline: SuggestedOutline): List<DraftShape> {
    if (!outline.isJoined) return shapes
    val parts = outline.places.toSet()
    return shapes.map { if (it.place in parts && it.mark != Mark.OBSTACLE) it.copy(match = null) else it }
}
