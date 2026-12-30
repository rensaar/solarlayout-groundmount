package com.rensaar.solarlayout.site.domain

import java.time.Instant

/** The user says that only the suggested outlines with these [numbers] are the land, as [acceptLand] does. */
fun SiteImport.acceptOutlines(
    numbers: Set<Int>,
    words: ObstacleWords,
    names: DefaultNames,
    current: SiteRevision?,
    at: Instant,
): SiteImport = acceptLand(TickedPlots(numbers), words, names, current, at)

/**
 * The user says that what they [ticked] is the land. The outlines, numbered
 * from 1 for the largest, become plots (Q68), and each other one is left out,
 * also when it was accepted before. One that the [words] name as an obstacle,
 * and that the import does not take as a plot itself, stays without a mark, or
 * an obstacle (A57). So it can be suggested as an obstacle next (A158). Single
 * shapes can be the land too, and then each other plot is left out (A161).
 *
 * A file can have thousands of outlines, 1 for each parcel, so all of them
 * are accepted in 1 pass over the draft. It grows as n log n with the shapes.
 */
fun SiteImport.acceptLand(
    ticked: TickedPlots,
    words: ObstacleWords,
    names: DefaultNames,
    current: SiteRevision?,
    at: Instant,
): SiteImport =
    changeShapes(at, UserAction.ACCEPT_OUTLINES) {
        refuseUnless(ticked.numbers.all { it in 1..suggestedOutlines.size }, Refusal.NO_SUCH_OUTLINE)
        val outlines = ticked.numbers.sorted().map { suggestedOutlines[it - 1] }
        val single =
            ticked.places
                .orEmpty()
                .sorted()
                .map(::shapeAt)
        refuseUnless(single.all { it.cannotBe(Mark.PLOT) == null }, Refusal.CANNOT_BE_THAT)
        refuseUnless(
            insideOutlines(outlines, single + outlines.mapNotNull(::draftOf)).isEmpty(),
            Refusal.INSIDE_OUTLINE,
        )

        // An outline that the file draws is a shape too, and may be ticked as 1.
        val land = outlines + (suggestedOutlines - outlines.toSet()).filter { placeOf(it) in ticked.places.orEmpty() }
        val plots = words.plotsIn(this).toSet()
        val (obstacles, others) =
            (suggestedOutlines - land.toSet()).partition { it !in plots && words.nameObstacle(it.name) }
        val cleared =
            others
                .flatMap(::shapesOf)
                .filterNot {
                    it.place in ticked.places.orEmpty()
                }.map { it.markedAs(Mark.LEFT_OUT) }
        val noPlots =
            obstacles
                .mapNotNull(::draftOf)
                .filter { it.mark == Mark.PLOT }
                .map { it.leftOut().copy(mark = null) }
        val gone = if (ticked.places == null) emptyList() else plotsBeside(land.mapNotNull(::draftOf) + single)
        // The marks of the outlines come last: they say more than that a plot is not ticked.
        val accepted = copy(shapes = shapes.with(gone).with(cleared + noPlots)).accepting(land, names, current)
        val free = accepted.freeNames(names)
        accepted.with(single.map { accepted[it.place - 1].markedAs(Mark.PLOT).named(free) })
    }

/** The plots of the draft without those among the [ticked], as left out. */
private fun SiteImport.plotsBeside(ticked: List<DraftShape>): List<DraftShape> {
    val places = ticked.map { it.place }.toSet()
    return ownShapes.filter { it.mark == Mark.PLOT && it.place !in places }.map { it.markedAs(Mark.LEFT_OUT) }
}

/**
 * The shapes to leave out with this [outline]. One that is not joined yet has
 * no shape, so these are its parts, but not a part that the user marked. An
 * outline that the user marked as an obstacle stays it.
 */
private fun SiteImport.shapesOf(outline: SuggestedOutline): List<DraftShape> {
    val drawn = draftOf(outline) ?: return partsOf(outline).filter { it.mark == null }
    return listOf(drawn).filter { it.mark != Mark.OBSTACLE }
}

/**
 * The shapes with each of the outlines that are the [land] as a plot. It
 * replaces the plots made from its parts or inside it (A58). A joined one
 * becomes 1 shape more, after the file's shapes, and is matched like any
 * other (Q24). All of them are matched together, so that the likeliest is
 * taken (A106).
 */
private fun SiteImport.accepting(
    land: List<SuggestedOutline>,
    names: DefaultNames,
    current: SiteRevision?,
): List<DraftShape> {
    val outlines = land.filterNot(::isAccepted)
    val (known, joined) = outlines.partition { draftOf(it) != null }
    val plots =
        known.associateWith { checkNotNull(draftOf(it)) } +
            joined.withIndex().associate { (i, outline) -> outline to joinedOutline(outline, shapes.size + i + 1) }
    // The parts of a joined outline are matched no more, so that it can be matched in their place.
    val released =
        outlines.filter { it.isJoined }.associateWith { outline ->
            partsOf(outline).filter { it.match != null && it.mark != Mark.OBSTACLE }
        }
    val replaced = shapes.plotsInside(outlines.associate { plots.getValue(it).place to shapeOf(it) })
    val changed =
        shapes
            .with(released.values.flatten().map { it.copy(match = null) })
            .with(replaced.values.flatten().map { it.leftOut() })
            .with(known.map { plots.getValue(it).markedAs(Mark.PLOT) })
    val added = joined.map { plots.getValue(it).markedAs(Mark.PLOT) }
    val again =
        plots.filter { (outline, plot) ->
            plot.place > shapes.size || plot.place in replaced || !released[outline].isNullOrEmpty()
        }
    val matched = copy(shapes = changed + added).matched(current, again.values.toList().places).shapes
    val free = matched.freeNames(names)
    // The largest is "Plot 1", as the list of outlines numbers them.
    return matched.with(outlines.map { matched[plots.getValue(it).place - 1].named(free) })
}

/** This shape as no part of the site, and no longer matched. */
internal fun DraftShape.leftOut() = markedAs(Mark.LEFT_OUT).copy(match = null)

/** The shapes where each plot inside 1 of these [lands], by their places, is left out. A land's own plot stays. */
internal fun List<DraftShape>.replacing(lands: Map<Int, AreaShape>): List<DraftShape> =
    with(plotsInside(lands).values.flatten().map { it.leftOut() })

/** The other plots inside each of the [lands], by the land's place. A land without 1 is left out. */
private fun List<DraftShape>.plotsInside(lands: Map<Int, AreaShape>): Map<Int, List<DraftShape>> {
    val plots = ShapesByPlace(filter { it.mark == Mark.PLOT })
    return lands
        .mapValues { (place, area) ->
            val land = Enclosure(area)
            plots.near(area).filter { it.place != place && land.holds(it.shape) }
        }.filterValues { it.isNotEmpty() }
}
