package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.algorithm.locate.SimplePointInAreaLocator
import org.locationtech.jts.geom.Envelope
import org.locationtech.jts.geom.Location
import org.locationtech.jts.geom.Polygon
import org.locationtech.jts.index.strtree.STRtree

/** Finds the outlines to suggest in the shapes of a file. */
internal object OutlineSuggestions {
    /**
     * The outer boundary of each piece of land that the clean outlines among
     * the [shapes] draw, the largest first, whatever it holds (Q76). Outlines
     * that touch, overlap or lie within 1 m of each other are 1 piece of land
     * (Q72). The order of points comes from names, and so does what is no part
     * of that land: an area that the [words] name as an obstacle (Q124). Only
     * such an area may share land with another outline.
     */
    fun findIn(
        shapes: List<DraftShape>,
        words: ObstacleWords,
    ): List<FoundOutline> {
        val drawn = shapes.filter { it.joinedFrom.isEmpty() }
        val others = ShapesByPlace(drawn.filter { it.uploaded !is PointShape })
        // A closed line that holds nothing may be an arrow or the frame of a note, so it is no land (Q69, A50).
        val outlines = outlinesDrawnBy(drawn).filter { it.isArea || it.holdsAnyOf(others) }
        val (obstacles, land) = outlines.partition { words.nameObstacle(it.name) }
        val lying = ObstaclesOnLand(land, obstacles, words)
        return (landFrom(land, lying.enclosed) + lying.besideLand.map(::alone))
            .sortedWith(
                compareByDescending<FoundOutline> { it.outline.area.squareMetres }.thenBy { it.outline.places.first() },
            )
    }

    /**
     * The outer boundary of each piece of [land]. An obstacle that the land
     * [enclosed] makes no hole in it, and is no part that it is joined from
     * (Q125).
     */
    fun landFrom(
        land: List<Outline>,
        enclosed: Set<Outline> = emptySet(),
    ): List<FoundOutline> =
        piecesOfLand(land + enclosed)
            .map { piece -> piece.partition { it in enclosed } }
            .mapNotNull { (within, parts) ->
                when (parts.size) {
                    // It lies in a hole, and touches nothing around it.
                    0 -> null

                    1 -> alone(parts.single())

                    else -> joined(parts, within)
                }
            }

    private fun alone(outline: Outline) =
        FoundOutline(SuggestedOutline(outline.name, outline.folder, outline.places, outline.area), outline.drawn)

    private fun joined(
        outlines: List<Outline>,
        enclosed: List<Outline>,
    ): FoundOutline {
        val boundary = outerBoundaryOf((outlines + enclosed).map { it.shape })
        val outline =
            SuggestedOutline(
                name = null,
                folder = outlines.map { it.folder }.reduce(::sharedFolder),
                places = outlines.flatMap { it.places }.sorted(),
                area = Land(listOf(boundary)).area,
                enclosed = enclosed.flatMap { it.places }.sorted(),
            )
        return FoundOutline(outline, boundary)
    }
}

/** The folders that both lie in, from the outermost. */
internal fun sharedFolder(
    one: List<String>,
    other: List<String>,
) = one.zip(other).takeWhile { (a, b) -> a == b }.map { it.first }

/** A clean outline that a file draws, from the area, the lines or the points at [places] (Q69, A44). */
internal class Outline(
    val name: String?,
    val folder: List<String>,
    val places: List<Int>,
    /** As the file draws it, or for an area as it is repaired or resolved. */
    val drawn: AreaShape,
    /** Whether it is land whatever it holds: an area, or points that were walked. */
    val isArea: Boolean,
    /** Without a defect. */
    val shape: AreaShape,
) {
    private val land by lazy { Enclosure(shape) }
    val area get() = land.area

    fun holdsAnyOf(others: ShapesByPlace) = others.near(shape).any { it.place !in places && land.holds(it.shape) }
}

/**
 * Each clean outline that the [shapes] draw: an area, or lines of 1 folder
 * that meet. An area counts as it is now, with what the user resolved (A55).
 * Points draw outlines only when there is nothing else.
 */
internal fun outlinesDrawnBy(shapes: List<DraftShape>): List<Outline> {
    if (shapes.all { it.uploaded is PointShape }) return outlinesOfPoints(shapes)
    val byPlace = shapes.associateBy { it.place }
    val areas =
        shapes.mapNotNull { draft ->
            draft.plotShape
                ?.takeIf { draft.isDrawnAsArea }
                ?.let { Outline(draft.name, draft.folder, listOf(draft.place), it, isArea = true, shape = it) }
        }
    val lines =
        shapes.filter { it.uploaded is LineShape }.groupBy { it.folder }.values.flatMap { lines ->
            joinedLines(lines).mapNotNull { outlineOfLines(byPlace.getValue(it.places.first()), it.places, it.outer) }
        }
    return areas + lines
}

/** Null when a defect is left open after the automatic repairs, so that the outline is not clean (A44). */
private fun outlineOfLines(
    first: DraftShape,
    places: List<Int>,
    drawn: AreaShape,
): Outline? {
    val check = BoundaryCheck(drawn)
    if (check.defects.any { it.state.isOpen }) return null
    return Outline(
        name = first.name.takeIf { places.size == 1 },
        folder = first.folder,
        places = places,
        drawn = drawn,
        isArea = false,
        shape = check.repaired ?: drawn,
    )
}

/**
 * The outer boundary of land drawn as these [areas] that lie within 1 m of each
 * other (Q43, Q72). Land that they enclose and none of them covers stays a
 * hole, unless it is only a gap between them (A51).
 */
internal fun outerBoundaryOf(areas: List<AreaShape>): AreaShape {
    val land = Land(areas)
    val boundary = land.plane.areasOf(land.pieces.maxBy { it.area }).single()
    return AreaShape(boundary.outer, boundary.holes.filterNot { land.isGap(it) }).clear()
}

/**
 * The [outlines] that make up each piece of land. An outline that larger ones
 * cover together draws no land of its own, so it is in none (A42, A43).
 */
internal fun piecesOfLand(outlines: List<Outline>): List<List<Outline>> {
    if (outlines.isEmpty()) return emptyList()
    val land = Land(outlines.map { it.shape })
    val drawn = outlines.map { it to land.plane.polygonOf(it.shape) }.sortedByDescending { it.second.area }
    val pieces = STRtree().apply { land.pieces.forEach { insert(it.envelopeInternal, it) } }
    return uncovered(drawn)
        .groupBy { (_, polygon) ->
            val inside = polygon.interiorPoint.coordinate
            // Only the point is looked at: the edge of the land may nearly touch itself, which other ways refuse.
            pieces.query(Envelope(inside)).map { it as Polygon }.first {
                SimplePointInAreaLocator.locate(inside, it) != Location.EXTERIOR
            }
        }.values
        .map { piece -> piece.map { it.first } }
}

/** The outlines [drawn], largest first, that those before them do not cover. */
private fun uncovered(drawn: List<Pair<Outline, Polygon>>): List<Pair<Outline, Polygon>> {
    val larger = STRtree().apply { drawn.forEachIndexed { i, (_, polygon) -> insert(polygon.envelopeInternal, i) } }
    return drawn.filterIndexed { i, (_, polygon) ->
        val before = larger.query(polygon.envelopeInternal).map { it as Int }.filter { it < i }
        val over = before.map { drawn[it].second }
        over.isEmpty() || sharedSquareMetres(union(over), polygon) < polygon.area * Enclosure.INSIDE
    }
}
