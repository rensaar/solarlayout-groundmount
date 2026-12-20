package com.rensaar.solarlayout.site.domain

/**
 * A plot of the current revision that the new file draws as 2 or more areas,
 * its [pieces], the largest first (A63). The user chooses the piece that
 * keeps the plot's ID. It is shown, and stops nothing.
 */
data class SplitPlot(
    val id: PlotId,
    val name: String,
    val pieces: List<Piece>,
) {
    /** The places of the pieces that nobody has marked: they would be left out, and their land lost (A35). */
    internal val unmarked get() = pieces.filter { !it.isMatched && it.mark == null }.map { it.place }
}

/** 1 of the areas that a new file draws for the land of a split plot, marked or not. */
data class Piece(
    val place: Int,
    val name: String?,
    /** The area of the whole piece, also where it lies outside the plot. */
    val area: Area,
    /** How much of the plot's land it covers, from 0 to 1. */
    val share: Double,
    /** Whether it is the piece that is proposed or confirmed as the plot. */
    val isMatched: Boolean,
    val mark: Mark?,
)

/** Each plot that the draft splits, with all its pieces. */
fun SiteImport.splitPlots(current: SiteRevision): List<SplitPlot> {
    val corrected = shapes.mapNotNull { shape -> shape.correctedPlot?.let { it to shape } }.toMap()
    if (corrected.isEmpty()) return emptyList()
    return Matching(current)
        .pieces(corrected, unmatchedAreas())
        .filterValues { it.size > 1 }
        .map { (id, pieces) -> SplitPlot(id, current.plot(id).name, pieces) }
}

/** The areas without a match, each piece of land once: a joined outline or the parts that it is joined from. */
private fun SiteImport.unmatchedAreas(): List<DraftShape> {
    val joined = shapes.filter { it.joinedFrom.isNotEmpty() }
    val parts = joined.filter { it.mark != Mark.LEFT_OUT }.flatMap { it.joinedFrom }.toSet()
    val unused = joined.filter { it.mark == Mark.LEFT_OUT }.map { it.place }.toSet()
    val others = parts + unused
    return shapes.filter { it.match == null && it.uploaded is AreaShape && it.place !in others }
}

/** An area that nobody has marked, and that is no match: it may be a piece of a split plot (A35). */
internal val DraftShape.isLooseArea get() = mark == null && match == null && uploaded is AreaShape

/** The plot that this shape is proposed or confirmed as; null when it is identical, left out or no plot. */
private val DraftShape.correctedPlot: PlotId?
    get() = match?.takeIf { it.state != MatchState.IDENTICAL && (awaitsAnswer || landId != null) }?.id as? PlotId
