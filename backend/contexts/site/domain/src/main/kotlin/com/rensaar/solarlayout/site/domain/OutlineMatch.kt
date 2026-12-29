package com.rensaar.solarlayout.site.domain

/**
 * Which plot of the current revision a suggested outline is, or [isPiece] of,
 * and whether it is drawn differently.
 */
data class OutlineMatch(
    val id: PlotId,
    /** The plot's name in the current revision. */
    val name: String,
    val isPiece: Boolean,
    val shapeChanged: Boolean,
)

/**
 * The plot of the [current] revision that each suggested outline is, or is a
 * piece of. A joined outline has the match that it gets when it is accepted.
 * New land is left out.
 */
fun SiteImport.outlineMatches(current: SiteRevision): Map<SuggestedOutline, OutlineMatch> {
    val draft =
        suggestedOutlines.filter { draftOf(it) == null }.fold(this) { draft, outline ->
            val joined = draft.joinedOutline(outline, draft.shapes.size + 1)
            draft.copy(shapes = draft.releasingPartsOf(outline) + joined).matched(current, setOf(joined.place))
        }
    val matching = Matching(current)
    val pieces = draft.splitPlots(current).flatMap { split -> split.pieces.map { it.place to split.id } }.toMap()
    return suggestedOutlines
        .mapNotNull { outline ->
            val shape = checkNotNull(draft.draftOf(outline))
            val split = pieces[shape.place]
            val id = shape.match?.id as? PlotId ?: split
            id?.let {
                val changed = Correction.SHAPE in matching.corrections(it, shape)
                outline to OutlineMatch(it, current.plot(it).name, isPiece = it == split, changed)
            }
        }.toMap()
}

/** The shapes where no part of a joined [outline] is matched any more, so that it can be matched in their place. */
private fun SiteImport.releasingPartsOf(outline: SuggestedOutline): List<DraftShape> =
    shapes.with(partsOf(outline).filter { it.mark != Mark.OBSTACLE }.map { it.copy(match = null) })
