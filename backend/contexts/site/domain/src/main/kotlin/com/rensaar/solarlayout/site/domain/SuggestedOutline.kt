package com.rensaar.solarlayout.site.domain

import java.time.Instant

/**
 * An outline of the file that may be the site's boundary, so the user may
 * want it as a plot (Q68, Q69). It is found once, when the draft starts (A48).
 */
data class SuggestedOutline(
    /** Its name in the file. A joined outline has none. */
    val name: String?,
    /** The folders it lies in, from the outermost. */
    val folder: List<String>,
    /** The place of the area or the closed line that draws it, or of each line and area that it is joined from. */
    val places: List<Int>,
    /** Its area without its holes, after the automatic repairs. */
    val area: Area,
) {
    /** True when it is joined from lines or areas, so that accepting it adds a shape to the draft. */
    val isJoined get() = places.size > 1
}

/** The shape to draw for a suggested [outline], after the automatic repairs. */
fun SiteImport.shapeOf(outline: SuggestedOutline): AreaShape {
    val drawn = boundaryOf(outline)
    return BoundaryCheck(drawn).repaired ?: drawn
}

/** The place of the [outline]'s shape in the draft. A joined one has none until it is accepted. */
fun SiteImport.placeOf(outline: SuggestedOutline): Int? = draftOf(outline)?.place

/** What the [outline]'s shape is called in the draft now. A joined one has no name until it is accepted. */
fun SiteImport.nameOf(outline: SuggestedOutline): String? = draftOf(outline)?.name

/** Whether the [outline]'s shape is marked as a plot, however that happened. */
fun SiteImport.isAccepted(outline: SuggestedOutline): Boolean = draftOf(outline)?.mark == Mark.PLOT

/** Why the [outline] cannot be accepted as a plot, or null when it can: it can only be left out (Q56). */
fun SiteImport.cannotAccept(outline: SuggestedOutline): NotCandidateCause? = draftOf(outline)?.cannotBe(Mark.PLOT)

internal fun SiteImport.draftOf(outline: SuggestedOutline): DraftShape? =
    if (outline.isJoined) {
        shapes.firstOrNull { it.joinedFrom == outline.places }
    } else {
        shapes.firstOrNull { it.place == outline.places.single() }
    }

/** The [outline] as the file draws it, or the outer boundary of the land that it is joined from. */
private fun SiteImport.boundaryOf(outline: SuggestedOutline): AreaShape {
    val places = outline.places.toSet()
    val parts = shapes.filter { it.place in places }
    // Lines are joined as when the outline was found: with each line of their folder.
    val folders = parts.filter { it.uploaded is LineShape }.map { it.folder }.toSet()
    val drawing = shapes.filter { it.place in places || (it.uploaded is LineShape && it.folder in folders) }
    val outlines = outlinesDrawnBy(drawing).filter { places.containsAll(it.places) }
    return outlines.singleOrNull()?.drawn ?: outerBoundaryOf(outlines)
}

/**
 * The shape that accepting a joined [outline] adds at [place]. It
 * has no name, so it gets a default one such as "Plot 1" (A49).
 */
internal fun SiteImport.joinedOutline(
    outline: SuggestedOutline,
    place: Int,
): DraftShape {
    val joined = DraftShape(place, null, outline.folder, boundaryOf(outline), joinedFrom = outline.places)
    return joined.checked(joined.check())
}

/**
 * Marks the suggested outlines with these [numbers], from 1 for the
 * largest, as plots (Q68). A joined outline becomes 1 shape
 * more, after the file's shapes, and is matched like any other (Q24).
 */
fun SiteImport.acceptOutlines(
    numbers: Set<Int>,
    names: DefaultNames,
    current: SiteRevision?,
    at: Instant,
): SiteImport =
    changeShapes(at) {
        refuseUnless(numbers.all { it in 1..suggestedOutlines.size }, Refusal.NO_SUCH_OUTLINE)
        numbers
            .sorted()
            .map { suggestedOutlines[it - 1] }
            .fold(this) { draft, outline ->
                draft.copy(shapes = draft.accepting(outline, names, current))
            }.shapes
    }

private fun SiteImport.accepting(
    outline: SuggestedOutline,
    names: DefaultNames,
    current: SiteRevision?,
): List<DraftShape> {
    val known = draftOf(outline)
    val shape = known ?: joinedOutline(outline, shapes.size + 1)
    refuseUnless(Mark.PLOT in shape.marks, Refusal.CANNOT_BE_THAT)
    val accepted = shape.markedAs(Mark.PLOT).named(names, takenNames())
    return if (known == null) (shapes + accepted).matched(current, accepted.place) else shapes.with(accepted)
}
