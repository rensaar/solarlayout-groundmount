package com.rensaar.solarlayout.site.domain

/**
 * The draft with what the import takes itself in a corrected file, where at
 * least 1 plot matches (A111): the suggested plots among the [found] outlines,
 * and then the suggested obstacles. For different land it takes nothing, and
 * the user has the steps of a first import (A109).
 */
internal fun SiteImport.takingSuggested(
    found: List<FoundOutline>,
    suggestions: SiteSuggestions,
    names: DefaultNames,
): SiteImport {
    if (shapes.none { it.landId is PlotId }) return copy(differentLand = true)
    val withPlots = copy(differentLand = false, shapes = PlotsToTake(this, suggestions, names).takenFrom(found))
    val obstacles = suggestions.obstaclesOf(withPlots)
    val byPlace = withPlots.shapes.associateBy { it.place }
    return withPlots.copy(
        shapes = withPlots.shapes.with(obstacles.map { byPlace.getValue(it.place).asObstacle(it.name, it.type) }),
    )
}

/**
 * Finds the plots that a corrected file adds to those that the [import] has
 * matched. An outline without a matched plot is new land. One that holds
 * matched plots gives its other areas, when those plots cover at least half of
 * it (A117). Each outline is compared only with the plots near it.
 */
private class PlotsToTake(
    private val import: SiteImport,
    private val suggestions: SiteSuggestions,
    names: DefaultNames,
) {
    private val shapes = import.shapes
    private val byPlace = shapes.associateBy { it.place }
    private val joined = shapes.filter { it.joinedFrom.isNotEmpty() }.associateBy { it.joinedFrom }
    private val matched = ShapesByPlace(shapes.filter { it.landId is PlotId })
    private val free = shapes.freeNames(names)

    fun takenFrom(found: List<FoundOutline>): List<DraftShape> {
        val land = suggestions.landOf(import).toSet()
        val plots = found.filter { it.outline in land }.flatMap(::plotsOf)
        val (known, joined) = plots.partition { it.place in byPlace }
        return shapes.with(known) + joined.mapIndexed { i, plot -> plot.copy(place = shapes.size + i + 1) }
    }

    private fun plotsOf(found: FoundOutline): List<DraftShape> {
        val land = Enclosure(found.shape)
        val inside = matched.near(found.shape).filter { land.holds(it.shape) }
        return when {
            inside.isEmpty() -> listOfNotNull(newLand(found))
            cover(inside, land) -> otherAreas(found.outline, inside)
            else -> emptyList()
        }.map { it.markedAs(Mark.PLOT).named(free) }
    }

    /** The outline's own shape, unless it is something else already. */
    private fun newLand(found: FoundOutline): DraftShape? {
        val places = found.outline.places
        val drawn = if (found.outline.isJoined) joined[places] else byPlace[places.single()]
        return (drawn ?: found.joinedAt(shapes.size + 1)).takeIf { it.mark == null }
    }

    private fun cover(
        plots: List<DraftShape>,
        land: Enclosure,
    ) = Land(plots.mapNotNull { it.plotShape }).area.squareMetres >= land.area.squareMetres * HALF

    /**
     * The parts of the [outline] that nothing has marked and that are no
     * obstacle by name. A line has no land alone.
     */
    private fun otherAreas(
        outline: SuggestedOutline,
        inside: List<DraftShape>,
    ): List<DraftShape> {
        val taken = inside.flatMap { it.joinedFrom }.toSet()
        return outline.places
            .filter { outline.isJoined && it !in taken }
            .mapNotNull(byPlace::get)
            .filter { it.mark == null && suggestions.typeOf(it) == null && it.markedAs(Mark.PLOT).plotShape != null }
    }

    private companion object {
        /** How much of an outline the matched plots must cover for its other areas to be plots too. */
        const val HALF = 0.5
    }
}
