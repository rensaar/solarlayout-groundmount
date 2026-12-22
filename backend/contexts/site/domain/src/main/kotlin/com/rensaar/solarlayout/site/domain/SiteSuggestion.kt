package com.rensaar.solarlayout.site.domain

import java.time.Instant

/** A shape that is suggested as an obstacle of this [type], because the file [name]s it so (Q83). */
data class SuggestedObstacle(
    val place: Int,
    val name: String,
    val type: ObstacleType,
)

/** What the import suggests as the site: the land and what stands on it or near it (Q82). */
data class SiteSuggestion(
    /** The largest first. Each becomes a plot. */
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

    /** Whether a suggested plot still waits for the user, who neither accepted it nor left it out. */
    internal fun plotsWaitIn(import: SiteImport) = landOf(import).any(import::awaits)

    /** Whether a suggested obstacle still waits for the user, who has not checked the obstacles. */
    internal fun obstaclesWaitIn(import: SiteImport) = !import.obstaclesChecked && obstaclesOf(import).isNotEmpty()

    /** The outlines without a pond or a road, and without the small boxes that belong to the drawing. */
    private fun landOf(import: SiteImport): List<SuggestedOutline> {
        val land = import.suggestedOutlines.filterNot(words::nameObstacle)
        val largest = land.firstOrNull()?.area ?: return emptyList()
        return land.filter { it.area.squareMetres >= largest.squareMetres * SMALLEST_PART }
    }

    /** The named shapes without a mark that affect the plots: inside, across an edge or within the largest setback. */
    internal fun obstaclesOf(import: SiteImport): List<SuggestedObstacle> {
        val plots = import.shapes.filter { it.mark == Mark.PLOT && it.plotShape != null }
        if (plots.isEmpty()) return emptyList()
        val shapes = plots.mapNotNull { it.plotShape }
        val plane = LocalPlane.centredOn(shapes)
        val land = NearbyLand(union(shapes.map(plane::polygonOf)), setbacks.largest)
        val corners = plots.flatMap { it.joinedFrom }.toSet()
        return import.shapes
            .filter { it.mark == null && it.match == null && it.cannotBe(Mark.OBSTACLE) == null }
            // A point that the boundary is joined from is a corner of it, whatever it is called.
            .filterNot { it.uploaded is PointShape && it.place in corners }
            .mapNotNull { shape -> typeOf(shape)?.let { shape to it } }
            .filter { (shape) -> land.isNear(plane.geometryOf(shape.shape)) }
            .map { (shape, type) -> SuggestedObstacle(shape.place, shape.name.orEmpty(), type) }
    }

    /** What the name and the drawing say together. A stream with an area is a water body. */
    private fun typeOf(shape: DraftShape): ObstacleType? {
        val type = shape.name?.let(words::typeOf)
        return when {
            shape.uploaded is PointShape -> type?.takeIf { it.kind in ON_A_POINT }
            shape.uploaded is AreaShape && type?.kind == ObstacleKind.STREAM -> ObstacleType.of(ObstacleKind.WATER_BODY)
            else -> type
        }
    }

    private companion object {
        /** The smallest outline that is suggested, as a part of the largest. */
        const val SMALLEST_PART = 0.01

        /** What a single point can stand for. Anything else has a length or an area that a point does not show. */
        val ON_A_POINT = setOf(ObstacleKind.TREE, ObstacleKind.BUILDING, ObstacleKind.OTHER)
    }
}

/** Whether nobody has said yet if this [outline] is the land. A joined one has no shape until it is accepted. */
private fun SiteImport.awaits(outline: SuggestedOutline): Boolean {
    val parts = outline.places.toSet()
    return draftOf(outline)?.let { it.mark == null } ?: shapes.any { it.place in parts && it.mark == null }
}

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
                    shape
                        .markedAs(Mark.OBSTACLE)
                        .described(name, ObstacleDescription(type.kind, type.lineVoltage))
                } else {
                    shape.markedAs(Mark.LEFT_OUT)
                }
            }
        shapes.with(answered)
    }
