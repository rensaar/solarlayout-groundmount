package com.rensaar.solarlayout.site.domain

import java.time.Instant

/** A shape that is suggested as an obstacle of this [type], because the file [name]s it so (Q83). */
data class SuggestedObstacle(
    val place: Int,
    val name: String,
    val type: ObstacleType,
    /** Why the user is asked to check its voltage once it is an obstacle. */
    val voltageToCheck: VoltageToCheck?,
)

/** What the import suggests as the site: the land and what stands on it or near it (Q82). */
data class SiteSuggestion(
    /** The largest first. Each may become a plot. */
    val outlines: List<SuggestedOutline>,
    /** In the file's order. None while the import has no plot. */
    val obstacles: List<SuggestedObstacle>,
)

/** Suggests the plots and the obstacles of a file by its drawing and its names, on a best-effort basis (Q82, Q83). */
class SiteSuggestions(
    private val words: ObstacleWords,
    private val setbacks: SetbackRules,
) {
    fun suggestFor(import: SiteImport) = SiteSuggestion(landOf(import), obstaclesOf(import))

    /** Whether a suggested obstacle still waits for the user, who has not checked the obstacles. */
    internal fun obstaclesWaitIn(import: SiteImport) = !import.obstaclesChecked && obstaclesOf(import).isNotEmpty()

    /** The outlines without a pond or a road, and without the small boxes that belong to the drawing. */
    internal fun landOf(import: SiteImport) = words.landIn(import.suggestedOutlines)

    /** Those of the land that the import takes as plots, when nobody says otherwise. */
    internal fun plotsOf(import: SiteImport) = words.plotsIn(import)

    internal fun outlinesIn(shapes: List<DraftShape>) = OutlineSuggestions.findIn(shapes, words)

    /**
     * The suggested outlines that are the land as it is chosen now. The first
     * plot answers which land that is, so an outline that nobody has answered
     * is then no longer chosen (A150). One whose name ends with a word for an
     * obstacle is chosen only by the user (A158).
     */
    fun chosenIn(import: SiteImport): List<SuggestedOutline> {
        val hasPlot = import.shapes.any { it.mark == Mark.PLOT }
        val plots = plotsOf(import).toSet()
        return landOf(import).filter {
            import.isAccepted(it) || (!hasPlot && it in plots && import.isWaiting(it))
        }
    }

    /** The named shapes without a mark that affect the plots: inside, across an edge or within the largest setback. */
    internal fun obstaclesOf(import: SiteImport): List<SuggestedObstacle> {
        val plots = import.nearbyPlots(setbacks) ?: return emptyList()
        val parts =
            import.shapes
                .filter { it.mark == Mark.PLOT && it.plotShape != null }
                .flatMap { it.joinedFrom }
                .toSet()
        val land = parts + plotsOf(import).flatMap { it.places }
        return import.shapes
            .filter { it.mark == null && it.match == null && it.cannotBe(Mark.OBSTACLE) == null }
            // A point that the boundary is joined from is a corner of it, whatever it is called.
            .filterNot { it.uploaded is PointShape && it.place in parts }
            .filterNot { !words.nameNoLand(it.name) && (it.place in land || mayBeLand(it, plots)) }
            .mapNotNull { shape -> namedType(shape)?.let { shape to it } }
            .filter { (shape) -> plots.isNear(shape.shape) }
            .map { (shape, type) ->
                SuggestedObstacle(shape.place, shape.name.orEmpty(), type, setbacks.lines.voltageToCheck(type))
            }
    }

    /** Whether this [shape] is an area to fix that is not inside the [plots]. It may be land once the user fixes it. */
    private fun mayBeLand(
        shape: DraftShape,
        plots: NearbyPlots,
    ) = shape.hasOpenDefect && (shape.uploaded as? AreaShape)?.let { !plots.surround(it) } ?: false

    /**
     * The type that the name and the drawing say together. It is a hint, and
     * decides nothing (A163). A stream with an area is a water body.
     */
    fun namedType(shape: DraftShape): ObstacleType? {
        val type = shape.name?.let(words::typeOf)
        val form = shape.uploaded.form
        if (form == Form.AREA && type?.kind == ObstacleKind.STREAM) return ObstacleType.of(ObstacleKind.WATER_BODY)
        return type?.takeIf { it.kind.canBe(form) }
    }

    /** Whether the [shape] is an obstacle by its name, so that it is no land (A74). */
    internal fun isNoLand(shape: DraftShape) = namedType(shape) != null && words.nameNoLand(shape.name)
}

/**
 * Those of the [outlines], the largest first, that are suggested as land. A
 * pond makes no plot beside it too small, however large it is.
 */
internal fun ObstacleWords.landIn(outlines: List<SuggestedOutline>): List<SuggestedOutline> {
    val land = outlines.filterNot { nameNoLand(it.name) }
    val largest = (land.firstOrNull { !nameObstacle(it.name) } ?: land.firstOrNull())?.area ?: return emptyList()
    return land.filter { it.area.squareMetres >= largest.squareMetres * SMALLEST_PART }
}

/**
 * Those of the land that the [import] takes as plots. "Plot near the canal" may
 * be land or not, so the user says it, unless the file has no other land (A158,
 * A159). An area to fix may be other land too.
 */
internal fun ObstacleWords.plotsIn(import: SiteImport): List<SuggestedOutline> {
    val (named, land) = landIn(import.suggestedOutlines).partition { nameObstacle(it.name) }
    val isOnlyLand = land.isEmpty() && named.size == 1 && import.areasToFix.all { nameObstacle(it.name) }
    return if (isOnlyLand) named else land
}

/** The smallest outline that is suggested, as a part of the largest. */
private const val SMALLEST_PART = 0.01

/** Whether nobody has said yet if this [outline] is the land. A joined one has no shape until it is accepted. */
internal fun SiteImport.isWaiting(outline: SuggestedOutline): Boolean =
    draftOf(outline)?.let { it.mark == null } ?: partsOf(outline).any { it.mark == null }

/**
 * The user says which of the obstacles that [suggestions] gives are
 * obstacles: those at these [places], which are marked with their types. Each
 * other suggested one is left out, and the obstacles are then checked (Q82).
 */
fun SiteImport.acceptObstacles(
    places: Set<Int>,
    suggestions: SiteSuggestions,
    at: Instant,
): SiteImport =
    changeShapes(at, UserAction.ACCEPT_OBSTACLES) {
        val suggested = suggestions.obstaclesOf(this)
        refuseUnless(suggested.map { it.place }.containsAll(places), Refusal.NO_SUCH_SUGGESTION)
        val byPlace = shapes.associateBy { it.place }
        val answered =
            suggested.map { (place, name, type) ->
                val shape = byPlace.getValue(place)
                if (place in places) {
                    shape.asObstacle(name, type)
                } else {
                    shape.markedAs(Mark.LEFT_OUT)
                }
            }
        shapes.with(answered)
    }

/** This shape as an obstacle with this [name] and [type], and the facts that the type starts with. */
internal fun DraftShape.asObstacle(
    name: String,
    type: ObstacleType,
) = markedAs(Mark.OBSTACLE).described(name, ObstacleDescription(type.kind, type.lineVoltage))
