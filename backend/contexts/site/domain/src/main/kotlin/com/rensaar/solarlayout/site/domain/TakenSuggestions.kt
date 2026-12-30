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
    return withPlots.withObstacles(suggestions.obstaclesOf(withPlots))
}

private fun SiteImport.withObstacles(suggested: List<SuggestedObstacle>): SiteImport =
    copy(shapes = shapes.with(suggested.map { byPlace.getValue(it.place).asObstacle(it.name, it.type) }))

/**
 * The draft of a corrected file after the user fixed the area at [place]: when
 * that is new land, the outline that it is now a part of, or the area alone,
 * becomes a plot by the same rules as at the start. It brings in no other land,
 * and what the user said or marked stays (A121). One that is named as an
 * obstacle becomes that, also as at the start (A158).
 */
internal fun SiteImport.takingFixed(
    place: Int,
    found: List<FoundOutline>,
    suggestions: SiteSuggestions,
    names: DefaultNames,
): SiteImport {
    val outline = found.firstOrNull { place in it.outline.places }
    if (outline == null || shapeAt(place).mark != null) return this
    return if (outline.outline in suggestions.plotsOf(this)) {
        copy(shapes = PlotsToTake(this, suggestions, names).takenWith(place, outline))
    } else {
        withObstacles(suggestions.obstaclesOf(this).filter { it.place == place })
    }
}

/** The shapes that the user marked, named, described, joined or matched. A fix alone says nothing about the land. */
private val SiteImport.saidByUser: Set<Int>
    get() =
        changes
            .filter { !it.isUndone && it.action != UserAction.RESOLVE && it.action != UserAction.UNDO_REPAIR }
            .flatMap { change -> change.shapes.map { it.place } + change.added.map { it.place } }
            .toSet()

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
        val land = suggestions.plotsOf(import).toSet()
        return adding(found.filter { it.outline in land }.flatMap(::plotsOf))
    }

    /**
     * The shapes with the area at [place] as a plot, or the [outline] that it
     * is a part of. New plots inside that outline are then a part of it. If the
     * user said something about 1 of its areas, the area at [place] stays alone.
     */
    fun takenWith(
        place: Int,
        outline: FoundOutline,
    ): List<DraftShape> {
        val taken = plotsWith(place, outline).firstOrNull { it.place == place || place in it.joinedFrom }
        if (taken == null) return shapes
        return adding(listOf(taken)).replacing(mapOf(taken.place to checkNotNull(taken.plotShape)))
    }

    private fun plotsWith(
        place: Int,
        outline: FoundOutline,
    ): List<DraftShape> {
        val land = Enclosure(outline.shape)
        val inside = shapes.filter { it.mark == Mark.PLOT && land.holds(it.shape) }
        val said = import.saidByUser
        val isFree = (inside.map { it.place } + outline.outline.places).none(said::contains)
        val isMatched = inside.any { it.landId is PlotId }
        return if (isFree || isMatched) plotsOf(outline) else listOfNotNull(alone(place, inside))
    }

    /** The area at [place] as a plot, unless a plot [inside] the outline would be the same land (A113). */
    private fun alone(
        place: Int,
        inside: List<DraftShape>,
    ): DraftShape? {
        val area = byPlace.getValue(place).markedAs(Mark.PLOT)
        val land = area.plotShape?.let(::Enclosure) ?: return null
        return area.named(free).takeIf { plot ->
            !suggestions.isNoLand(plot) && inside.none { land.holds(it.shape) }
        }
    }

    private fun adding(plots: List<DraftShape>): List<DraftShape> {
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
            .filter { it.mark == null && !suggestions.isNoLand(it) && it.markedAs(Mark.PLOT).plotShape != null }
    }

    private companion object {
        /** How much of an outline the matched plots must cover for its other areas to be plots too. */
        const val HALF = 0.5
    }
}
