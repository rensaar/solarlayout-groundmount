package com.rensaar.solarlayout.site.domain

/** What becomes of a plot or an obstacle when the user says that the shape proposed as it is a new one. */
enum class IfNew { REMOVED, KEPT, DROPPED }

/**
 * An import as the user reviews it. Of the obstacles added by hand in the
 * revision that it started from, the [import] holds the kept ones and those
 * that the user removed, and [droppedObstacles] says how many are not on the
 * new land (Q88, A83). It is null while there is no plot, and for a draft
 * without a file, which drops none. For each match that waits for an answer,
 * by the shape's place, [ifNew] says what "No" does to the plot or obstacle
 * that the site has now (A82). It is empty while there is no plot.
 */
data class ReviewedImport(
    val import: SiteImport,
    val droppedObstacles: Int?,
    val ifNew: Map<Int, IfNew> = emptyMap(),
)

/**
 * Finds which obstacles added by hand this import from a file keeps: those
 * near a plot, by the [rules] for a suggested obstacle (A80). A shape of the
 * file that is the same obstacle, or that waits for the user to say so, stands
 * in its place (A82, A90).
 *
 * The draft stores each of them and never which are kept, so this is right
 * after each change of the plots, and after Undo and Redo (A91). It grows as
 * [NearbyLand] does.
 */
fun SiteImport.reviewed(rules: SetbackRules): ReviewedImport {
    val carried = shapes.filter(::isCarriedOver)
    if (source.editedFrom != null) return ReviewedImport(this, null)
    val inFile = ownShapes.filter { it.landId != null || it.awaitsAnswer }.mapNotNull { it.match?.id }.toSet()
    val (removed, others) = carried.filter { it.match?.id !in inFile }.partition(::isRemoved)
    val plots = nearbyPlots(rules)
    val kept = others.filter { plots?.isNear(it.shape) == true }
    val byHand = carried.associateBy { it.match?.id }

    fun ifNew(id: LandId): IfNew {
        val obstacle = byHand[id]
        return when {
            obstacle == null || isRemoved(obstacle) -> IfNew.REMOVED
            plots?.isNear(obstacle.shape) == true -> IfNew.KEPT
            else -> IfNew.DROPPED
        }
    }
    val asked = if (plots == null) emptyList() else ownShapes.filter { it.awaitsAnswer }
    val shown = (kept + removed).map { it.place }.toSet()
    return ReviewedImport(
        import = copy(shapes = shapes.filter { !isCarriedOver(it) || it.place in shown }),
        droppedObstacles = plots?.let { others.size - kept.size },
        ifNew = asked.associate { it.place to ifNew(checkNotNull(it.match).id) },
    )
}

/** Whether this is an obstacle added by hand that an import from a file holds beside the shapes of the file. */
internal fun SiteImport.isCarriedOver(shape: DraftShape) = source.editedFrom == null && shape.origin == Origin.BY_HAND

/** The shapes without the obstacles added by hand that an import from a file holds beside them. */
val SiteImport.ownShapes: List<DraftShape> get() = shapes.filterNot(::isCarriedOver)
