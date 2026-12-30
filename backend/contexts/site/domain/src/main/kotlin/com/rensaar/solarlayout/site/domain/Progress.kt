package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.util.GeometryFixer
import java.time.Instant

/**
 * Something in a draft that only the user can decide: how to resolve the open
 * defects of the obstacle at [place] (A62). A missing type is not one: it
 * belongs to the obstacles. Nor is an open defect in a plot, which is a
 * [PlotToFix], or a match, which the import takes itself (A106).
 */
data class Question(
    val place: Int,
)

/** The questions that wait for the user. */
internal val SiteImport.openQuestions: Set<Question>
    get() = shapes.filter { it.mark == Mark.OBSTACLE && it.hasOpenDefect }.map { Question(it.place) }.toSet()

/** The user says that the obstacles are complete, also when there is none (A61). */
fun SiteImport.checkObstacles(at: Instant): SiteImport =
    change(at, UserAction.CHECK_OBSTACLES) {
        refuseFixedShapes()
        this
    }

/** An area with an open defect that may be a boundary once the user fixes it (A56). */
data class AreaToFix(
    val place: Int,
    val name: String?,
)

/** A plot with an open defect, whose land is not known until the user resolves it. */
data class PlotToFix(
    val place: Int,
    val name: String?,
)

/** What is done and what is left in a draft from a file, as facts about the draft. */
data class ImportProgress(
    /** Whether a suggested obstacle still waits for the user (Q82). */
    val obstaclesSuggested: Boolean,
    /** The largest first. */
    val areasToFix: List<AreaToFix>,
    /** In the file's order. */
    val plotsToFix: List<PlotToFix>,
    /** Whether the land of the site is known, so that the user can go on to the obstacles. */
    val boundaryDone: Boolean,
    val obstaclesChecked: Boolean,
    /** In the file's order. */
    val questionsOpen: List<Question>,
    val questionsAnswered: Int,
    /** Whether nothing stops the confirmation. Obstacles that are not checked do not (A61). */
    val readyToConfirm: Boolean,
)

/**
 * The progress of an import from a file, when the site's current revision is
 * [currentRevision]. One that started from the current revision only changes
 * names and facts, so it has none (Q36). The [suggestions] say what still
 * waits for the user, and the [limit] how much land the plots may have.
 */
fun ReviewedImport.progress(
    currentRevision: Int?,
    suggestions: SiteSuggestions,
    limit: AreaLimit,
): ImportProgress? {
    if (import.source.editedFrom != null) return null
    val plotsToFix =
        import.shapes.filter { it.mark == Mark.PLOT && it.hasOpenDefect }.map {
            PlotToFix(
                it.place,
                it.name,
            )
        }
    return ImportProgress(
        obstaclesSuggested = suggestions.obstaclesWaitIn(import),
        areasToFix = import.areasToFix,
        plotsToFix = plotsToFix,
        boundaryDone = boundaryProblems.isEmpty(),
        obstaclesChecked = import.obstaclesChecked,
        questionsOpen = import.openQuestions.toList(),
        questionsAnswered = import.answered.size,
        readyToConfirm = blockers(currentRevision, limit).isEmpty(),
    )
}

/**
 * Why the land of the site is not known yet: there is no plot, an area or a
 * plot is to be fixed, or 2 plots overlap. The boundary is done when there is no such reason, and
 * each of them stops the confirmation (Q101).
 */
internal val ReviewedImport.boundaryProblems: List<Problem>
    get() {
        val plots = import.shapes.filter { it.mark == Mark.PLOT }
        val toFix = plots.filter { it.hasOpenDefect }.map { it.place } + import.areasToFix.map { it.place }
        val toSolve = overlaps.filter { it.state == OverlapState.TO_SOLVE }.flatMap { it.places }.distinct()
        val problems =
            toFix.map { Problem(ProblemKind.OPEN_DEFECT, it) } + toSolve.map { Problem(ProblemKind.PLOTS_OVERLAP, it) }
        return if (plots.isEmpty()) problems + Problem(ProblemKind.NO_PLOT) else problems
    }

/**
 * The areas with an open defect and no mark, the largest first. One inside a
 * suggested outline is a pond or a parcel, which waits until the user marks
 * it (A56).
 */
internal fun SiteImport.findAreasToFix(): List<AreaToFix> {
    val open = shapes.filter { it.isDrawnAsArea && it.mark == null && it.hasOpenDefect }
    if (open.isEmpty()) return emptyList()
    val outlines = suggestedOutlines.map { Enclosure(shapeOf(it)) }
    return open
        .filter { shape -> outlines.none { it.holdsEdgeOf(shape.uploaded as AreaShape) } }
        .sortedByDescending { (it.uploaded as AreaShape).roughSize() }
        .map { AreaToFix(it.place, it.name) }
}

/** The land that this boundary encloses, in square metres, whatever is wrong with it. */
private fun AreaShape.roughSize(): Double {
    if (outer.toSet().size < SiteImport.FEWEST_POINTS_TO_JOIN) return 0.0
    val edge = AreaShape(outer)
    return GeometryFixer.fix(LocalPlane.centredOn(listOf(edge)).polygonOf(edge)).area
}

/**
 * The total area of the draft's plots, with shared land counted once, as for
 * a site revision (Q28). Null while there is no plot, or while a plot has an
 * open defect, because its land is not known yet (A64).
 */
fun SiteImport.areaOfPlots(): Area? {
    val plots = shapes.count { it.mark == Mark.PLOT }
    return if (plots == 0 || knownPlots.size < plots) null else knownLand
}
