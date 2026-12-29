package com.rensaar.solarlayout.site.domain

/**
 * An import as the user reviews it. Of the obstacles added by hand in the
 * revision that it started from, the [import] holds the kept ones and those
 * that the user removed, and the [droppedObstacles] are those that are not on
 * the new land (Q88, A83). They are null while there is no plot, and for a
 * draft without a file, which drops none.
 */
data class ReviewedImport(
    val import: SiteImport,
    val droppedObstacles: Set<LandId>?,
) {
    /** What the confirmation does against the [current] revision, with the obstacles that it drops marked as such. */
    fun changesAgainst(current: SiteRevision?): List<Change> =
        import.changesAgainst(current).map { it.copy(isDropped = it.id in droppedObstacles.orEmpty()) }
}

/**
 * Finds which obstacles added by hand this import from a file keeps: those
 * near a plot, by the [rules] for a suggested obstacle or within its own
 * setback (A80, A127). A shape of the
 * file that is the same obstacle stands in its place (A82, A90).
 *
 * The draft stores each of them and never which are kept, so this is right
 * after each change of the plots, and after Undo and Redo (A91). It grows as
 * [NearbyLand] does.
 */
fun SiteImport.reviewed(rules: SetbackRules): ReviewedImport {
    val carried = shapes.filter(::isCarriedOver)
    if (source.editedFrom != null) return ReviewedImport(this, null)
    val inFile = ownShapes.mapNotNull { it.landId }.toSet()
    val (removed, others) = carried.filter { it.match?.id !in inFile }.partition(::isRemoved)
    val plots = nearbyPlots(rules)
    val kept = others.filter { plots?.isNear(it.shape, it.ownSetback) == true }
    val shown = (kept + removed).map { it.place }.toSet()
    return ReviewedImport(
        import = copy(shapes = shapes.filter { !isCarriedOver(it) || it.place in shown }),
        droppedObstacles = plots?.let { (others - kept.toSet()).mapNotNull { it.match?.id }.toSet() },
    )
}

/** Whether this is an obstacle added by hand that an import from a file holds beside the shapes of the file. */
internal fun SiteImport.isCarriedOver(shape: DraftShape) = source.editedFrom == null && shape.origin == Origin.BY_HAND

/** The shapes without the obstacles added by hand that an import from a file holds beside them. */
val SiteImport.ownShapes: List<DraftShape> get() = shapes.filterNot(::isCarriedOver)
