package com.rensaar.solarlayout.site.domain

/**
 * An import as the user reviews it. Of the obstacles added by hand in the
 * revision that it started from, the [import] holds the kept ones and those
 * that the user removed, and the [droppedObstacles] are those that are not on
 * the new land (Q88, A83). They are null while there is no plot, and for a
 * draft without a file, which drops none.
 *
 * Each plot of the [import] has the land that it keeps, and is left out when
 * it has none. The [overlaps] say where plots share land, and what became of it.
 */
data class ReviewedImport(
    val import: SiteImport,
    val droppedObstacles: Set<LandId>?,
    val overlaps: List<Overlap>,
) {
    /** What the confirmation does against the [current] revision, with the obstacles that it drops marked as such. */
    fun changesAgainst(current: SiteRevision?): List<Change> =
        import.changesAgainst(current).map { it.copy(isDropped = it.id in droppedObstacles.orEmpty()) }
}

/**
 * The import as the user reviews it, against the [current] revision that it
 * started from. The draft stores the user's answers and never what follows
 * from them, so this is right after each change, and after Undo and Redo (A91).
 */
fun SiteImport.reviewed(
    rules: SetbackRules,
    current: SiteRevision?,
): ReviewedImport {
    val solved = solvedOverlaps(current) ?: return keepingObstacles(rules, emptyList())
    val lost = solved.keptLand
    val changed =
        shapes.filter { it.place in lost }.map { plot ->
            lost[plot.place]?.let { plot.copy(keptLand = it) } ?: plot.copy(mark = Mark.LEFT_OUT)
        }
    return copy(shapes = shapes.with(changed)).keepingObstacles(rules, solved.overlaps)
}

/**
 * Finds which obstacles added by hand this import from a file keeps: those
 * near a plot, by the [rules] for a suggested obstacle or within its own
 * setback (A80, A127). A shape of the
 * file that is the same obstacle stands in its place (A82, A90).
 *
 * It grows as [NearbyLand] does.
 */
private fun SiteImport.keepingObstacles(
    rules: SetbackRules,
    overlaps: List<Overlap>,
): ReviewedImport {
    val carried = shapes.filter(::isCarriedOver)
    if (source.editedFrom != null) return ReviewedImport(this, null, overlaps)
    val inFile = ownShapes.mapNotNull { it.landId }.toSet()
    val (removed, others) = carried.filter { it.match?.id !in inFile }.partition(::isRemoved)
    val plots = nearbyPlots(rules)
    val kept = others.filter { plots?.isNear(it.shape, it.ownSetback) == true }
    val shown = (kept + removed).map { it.place }.toSet()
    return ReviewedImport(
        import = copy(shapes = shapes.filter { !isCarriedOver(it) || it.place in shown }),
        droppedObstacles = plots?.let { (others - kept.toSet()).mapNotNull { it.match?.id }.toSet() },
        overlaps = overlaps,
    )
}

/** Whether this is an obstacle added by hand that an import from a file holds beside the shapes of the file. */
internal fun SiteImport.isCarriedOver(shape: DraftShape) = source.editedFrom == null && shape.origin == Origin.BY_HAND

/** The shapes without the obstacles added by hand that an import from a file holds beside them. */
val SiteImport.ownShapes: List<DraftShape> get() = shapes.filterNot(::isCarriedOver)
