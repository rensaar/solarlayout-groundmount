package com.rensaar.solarlayout.site.domain

/**
 * An outline of the file that may be the site's boundary, so the user may
 * want it as a plot (Q68, Q69). No 2 suggested outlines share land, except 1
 * that is named as an obstacle (A158).
 */
data class SuggestedOutline(
    /** Its name in the file. A joined outline has none. */
    val name: String?,
    /** The folders it lies in, from the outermost. */
    val folder: List<String>,
    /** The place of the area or closed line that draws it, or of each line, area or point that it is joined from. */
    val places: List<Int>,
    /** Its area without its holes, as it is repaired or resolved. */
    val area: Area,
    /**
     * The places of the named obstacles that lie inside a joined outline, with
     * its land all around them. It is not joined from them, and has no hole
     * there (Q125).
     */
    val enclosed: List<Int> = emptyList(),
) {
    /** True when it is joined from lines, areas or points, so that accepting it adds a shape to the draft. */
    val isJoined get() = places.size > 1
}

/** A suggested [outline] with its [boundary]: as the file draws it, or the outer one of the land it is joined from. */
internal class FoundOutline(
    val outline: SuggestedOutline,
    val boundary: AreaShape,
) {
    /** The boundary as it is repaired or resolved. */
    val shape: AreaShape get() = BoundaryCheck(boundary).repaired ?: boundary

    /**
     * The shape that a joined outline adds to a draft at [place]. It has no
     * name, so it gets a default one such as "Plot 1" (A49).
     */
    fun joinedAt(place: Int): DraftShape {
        val joined = DraftShape(place, null, outline.folder, boundary, joinedFrom = outline.places)
        return joined.checked(joined.check())
    }
}

/** The shape to draw for a suggested [outline], as it is repaired or resolved. */
fun SiteImport.shapeOf(outline: SuggestedOutline): AreaShape = FoundOutline(outline, boundaryOf(outline)).shape

/** The place of the [outline]'s shape in the draft. A joined one has none until it is accepted. */
fun SiteImport.placeOf(outline: SuggestedOutline): Int? = draftOf(outline)?.place

/** What the [outline]'s shape is called in the draft now. A joined one has no name until it is accepted. */
fun SiteImport.nameOf(outline: SuggestedOutline): String? = draftOf(outline)?.name

/** Whether the [outline]'s shape is marked as a plot, however that happened. */
fun SiteImport.isAccepted(outline: SuggestedOutline): Boolean = draftOf(outline)?.mark == Mark.PLOT

/**
 * The [outline]'s shape in the draft. After a fix, the same shapes may join
 * into another boundary, and the plot accepted before is not it (A55).
 */
internal fun SiteImport.draftOf(outline: SuggestedOutline): DraftShape? =
    if (outline.isJoined) {
        byParts[outline.places]?.firstOrNull { it.uploaded == boundaryOf(outline) }
    } else {
        byPlace[outline.places.single()]
    }

/** The shapes that draw the [outline], or that it is joined from. */
internal fun SiteImport.partsOf(outline: SuggestedOutline): List<DraftShape> = outline.places.mapNotNull(byPlace::get)

private fun SiteImport.boundaryOf(outline: SuggestedOutline) = outlineBoundaries.getValue(outline).value

/** The [outline] as the file draws it, or the outer boundary of the land that it is joined from. */
internal fun SiteImport.boundaryDrawnFor(outline: SuggestedOutline): AreaShape {
    val places = outline.places.toSet()
    val (lines, others) = partsOf(outline).partition { it.uploaded is LineShape }
    // Lines are joined as when the outline was found: with each line of their folder.
    val drawnByLines = lines.mapNotNull { outlinesOfLines[it.place] }.sortedBy { it.index }.map { it.value }
    val outlines = outlinesDrawnBy(others) + drawnByLines.filter { places.containsAll(it.places) }
    return outlines.singleOrNull()?.drawn
        ?: outerBoundaryOf((outlines + outlinesDrawnBy(outline.enclosed.mapNotNull(byPlace::get))).map { it.shape })
}

/** The shape that accepting a joined [outline] adds at [place]. */
internal fun SiteImport.joinedOutline(
    outline: SuggestedOutline,
    place: Int,
): DraftShape = FoundOutline(outline, boundaryOf(outline)).joinedAt(place)

/** The joined [outlines] as shapes: the 1 that the draft has, or a new 1 after its shapes. */
internal fun SiteImport.joinedOutlines(outlines: List<FoundOutline>): List<DraftShape> {
    val joined = outlines.filter { it.outline.isJoined }
    return joined.mapIndexed { i, found ->
        byParts[found.outline.places]?.firstOrNull { it.uploaded == found.boundary }
            ?: found.joinedAt(shapes.size + i + 1)
    }
}
