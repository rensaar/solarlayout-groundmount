package com.rensaar.solarlayout.site.domain

/**
 * A plot of the current revision that the new file draws as 2 or more areas.
 * [unmarked] are the places of the pieces that nobody has marked: they would
 * be left out, and their land lost. It is shown, and stops nothing.
 */
data class SplitPlot(
    val id: PlotId,
    val name: String,
    val unmarked: List<Int>,
)

/** Each split plot with a piece that nobody has marked. */
fun SiteImport.splitPlots(current: SiteRevision): List<SplitPlot> {
    val loose = shapes.filter { it.isLooseArea }
    val corrected = shapes.mapNotNull { shape -> shape.correctedPlot?.let { it to shape } }.toMap()
    if (loose.isEmpty() || corrected.isEmpty()) return emptyList()
    return Matching(current)
        .pieces(corrected, loose)
        .filterValues { it.isNotEmpty() }
        .map { (id, pieces) -> SplitPlot(id, current.plot(id).name, pieces) }
}

/** An area that nobody has marked, and that is no match: it may be a piece of a split plot (A35). */
internal val DraftShape.isLooseArea get() = mark == null && match == null && uploaded is AreaShape

/** The plot that this shape is proposed or confirmed as; null when it is identical, left out or no plot. */
private val DraftShape.correctedPlot: PlotId?
    get() = match?.takeIf { it.state != MatchState.IDENTICAL && (awaitsAnswer || landId != null) }?.id as? PlotId
