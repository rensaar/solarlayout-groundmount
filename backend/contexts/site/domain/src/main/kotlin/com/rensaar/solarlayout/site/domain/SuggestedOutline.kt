package com.rensaar.solarlayout.site.domain

import java.time.Instant

/**
 * An outline of the file that may be the site's boundary, so the user may
 * want it as a plot (Q68, Q69). It is found once, when the draft starts (A48).
 */
data class SuggestedOutline(
    /** Its name in the file. An outline joined from lines has none. */
    val name: String?,
    /** The folders it lies in, from the outermost. */
    val folder: List<String>,
    /** The place of the area or the closed line that draws it, or of each line that it is joined from. */
    val places: List<Int>,
    /** Its area without its holes, after the automatic repairs. */
    val area: Area,
) {
    /** True when it is joined from lines, so that accepting it adds a shape to the draft. */
    val isJoined get() = places.size > 1
}

/** Finds the outlines to suggest in the shapes of a file. */
internal object OutlineSuggestions {
    /**
     * Each clean outline among the [shapes] that holds other areas or lines,
     * the largest first (Q69). 1 inside another suggested outline is not
     * suggested. Names are never used to guess.
     */
    fun suggestFrom(shapes: List<DraftShape>): List<SuggestedOutline> {
        val others = ShapesByPlace(shapes.filter { it.uploaded !is PointShape })
        val holding =
            (areas(shapes) + lines(shapes))
                .filter { outline ->
                    others.near(outline.shape).any { it.place !in outline.places && outline.holds(it) }
                }.sortedWith(compareByDescending<Outline> { it.land.area.squareMetres }.thenBy { it.places.first() })
        val suggested = mutableListOf<Outline>()
        for (outline in holding) {
            if (suggested.none { it.land.holds(outline.shape) }) suggested += outline
        }
        return suggested.map { SuggestedOutline(it.name, it.folder, it.places, it.land.area) }
    }

    private fun areas(shapes: List<DraftShape>): List<Outline> =
        shapes.filter { it.uploaded is AreaShape }.mapNotNull { draft ->
            draft.plotShape?.let { Outline(draft.name, draft.folder, listOf(draft.place), it) }
        }

    /** An outline is clean when no defect is left open in it after the automatic repairs (A44). */
    private fun lines(shapes: List<DraftShape>): List<Outline> {
        val byPlace = shapes.associateBy { it.place }
        return shapes.filter { it.uploaded is LineShape }.groupBy { it.folder }.flatMap { (folder, lines) ->
            joinedLines(lines).mapNotNull { joined ->
                val check = BoundaryCheck(joined.outer)
                if (check.defects.any { it.state.isOpen }) return@mapNotNull null
                val name = joined.places.singleOrNull()?.let { byPlace.getValue(it).name }
                Outline(name, folder, joined.places, check.repaired ?: joined.outer)
            }
        }
    }

    private class Outline(
        val name: String?,
        val folder: List<String>,
        val places: List<Int>,
        val shape: AreaShape,
    ) {
        val land by lazy { Enclosure(shape) }

        fun holds(other: DraftShape) = other.place !in places && land.holds(other.shape)
    }
}

/** The shape to draw for a suggested [outline], after the automatic repairs. */
fun SiteImport.shapeOf(outline: SuggestedOutline): AreaShape {
    val drawn = boundaryOf(outline)
    return BoundaryCheck(drawn).repaired ?: drawn
}

/** The place of the [outline]'s shape in the draft. One joined from lines has none until it is accepted. */
fun SiteImport.placeOf(outline: SuggestedOutline): Int? = draftOf(outline)?.place

/** The [outline]'s name: its name in the file, or for 1 joined from lines its shape's, once it is accepted. */
fun SiteImport.nameOf(outline: SuggestedOutline): String? =
    if (outline.isJoined) draftOf(outline)?.name else outline.name

/** Whether the [outline]'s shape is marked as a plot, however that happened. */
fun SiteImport.isAccepted(outline: SuggestedOutline): Boolean = draftOf(outline)?.mark == Mark.PLOT

internal fun SiteImport.draftOf(outline: SuggestedOutline): DraftShape? =
    if (outline.isJoined) {
        shapes.firstOrNull { it.joinedFrom == outline.places }
    } else {
        shapes.firstOrNull { it.place == outline.places.single() }
    }

/** The [outline] as the file draws it. */
private fun SiteImport.boundaryOf(outline: SuggestedOutline): AreaShape {
    val parts = outline.places.toSet().let { places -> shapes.filter { it.place in places } }
    return parts.singleOrNull()?.drawnArea ?: joinedLines(parts).single().outer
}

/**
 * The shape that accepting an [outline] joined from lines adds at [place]. It
 * takes the name of its folder, unless another outline has the same (A49).
 */
internal fun SiteImport.joinedOutline(
    outline: SuggestedOutline,
    place: Int,
): DraftShape {
    val isOnlyOne = suggestedOutlines.count { it.isJoined && it.folder == outline.folder } == 1
    val name =
        outline.folder
            .lastOrNull()
            ?.trim()
            ?.take(DraftShape.NAME_MAX)
            ?.takeIf { it.isNotEmpty() && isOnlyOne }
    val joined = DraftShape(place, name, outline.folder, boundaryOf(outline), joinedFrom = outline.places)
    return joined.checked(joined.check())
}

/**
 * Marks the suggested outlines with these [numbers], from 1 for the
 * largest, as plots (Q68). An outline joined from lines becomes 1 shape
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
