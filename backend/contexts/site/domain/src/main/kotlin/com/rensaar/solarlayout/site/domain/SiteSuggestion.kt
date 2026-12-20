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
    /** In the file's order. */
    val obstacles: List<SuggestedObstacle>,
    /** How many other shapes a confirmation would leave out, once this is accepted. */
    val leftOut: Int,
)

/** Suggests the plots and the obstacles of a file by its drawing and its names, on a best-effort basis (Q82, Q83). */
class SiteSuggestions(
    private val words: ObstacleWords,
    private val setbacks: SetbackRules,
) {
    fun suggestFor(import: SiteImport): SiteSuggestion {
        val outlines = landOf(import)
        val obstacles = if (outlines.isEmpty()) emptyList() else obstaclesNear(import, outlines)
        val taken = outlines.flatMap { it.places }.toSet() + obstacles.map { it.place }
        return SiteSuggestion(outlines, obstacles, leftOut = import.leftOut.count { it.place !in taken })
    }

    /** Whether there is a site to accept in the [import]. */
    internal fun suggestsLand(import: SiteImport) = landOf(import).isNotEmpty()

    /** The outlines without a pond or a road, and without the small boxes that belong to the drawing. */
    private fun landOf(import: SiteImport): List<SuggestedOutline> {
        val land = import.suggestedOutlines.filter { outline -> outline.name?.let(words::typeOf) == null }
        val largest = land.firstOrNull()?.area ?: return emptyList()
        return land.filter { it.area.squareMetres >= largest.squareMetres * SMALLEST_PART }
    }

    /** The named shapes that affect the plots: inside 1, across its edge, or within the largest setback of it. */
    private fun obstaclesNear(
        import: SiteImport,
        outlines: List<SuggestedOutline>,
    ): List<SuggestedObstacle> {
        val plots = outlines.map(import::shapeOf)
        val plane = LocalPlane.centredOn(plots)
        val land = union(plots.map(plane::polygonOf))
        val corners = outlines.filter { it.isJoined }.flatMap { it.places }.toSet()
        return import.shapes
            .filter { it.mark == null && it.match == null && it.cannotBe(Mark.OBSTACLE) == null }
            // A point that the boundary is joined from is a corner of it, whatever it is called.
            .filterNot { it.uploaded is PointShape && it.place in corners }
            .mapNotNull { shape -> typeOf(shape)?.let { shape to it } }
            .filter { (shape) -> land.isWithinDistance(plane.geometryOf(shape.shape), setbacks.largest.metres) }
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

/**
 * The user takes all that [suggestions] gives for the draft, having seen it
 * on the map (Q84): its outlines become plots, its obstacles are marked with
 * their types, and the obstacles are then checked. Other shapes keep no mark.
 */
fun SiteImport.acceptSuggestion(
    suggestions: SiteSuggestions,
    names: DefaultNames,
    current: SiteRevision?,
    at: Instant,
): SiteImport =
    changeShapes(at, UserAction.ACCEPT_SUGGESTION) {
        val (outlines, obstacles) = suggestions.suggestFor(this)
        refuseUnless(outlines.isNotEmpty(), Refusal.NOTHING_SUGGESTED)
        val land = outlines.fold(this) { draft, next -> draft.copy(shapes = draft.accepting(next, names, current)) }
        val marked =
            obstacles.map { (place, name, type) ->
                land
                    .shapeAt(place)
                    .markedAs(Mark.OBSTACLE)
                    .described(name, ObstacleDescription(type.kind, type.lineVoltage))
            }
        land.shapes.with(marked)
    }
