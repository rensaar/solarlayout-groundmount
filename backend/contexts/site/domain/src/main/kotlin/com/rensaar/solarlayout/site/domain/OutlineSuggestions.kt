package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.Polygon
import org.locationtech.jts.index.strtree.STRtree

/** Finds the outlines to suggest in the shapes of a file. */
internal object OutlineSuggestions {
    /**
     * The outer boundary of each piece of land that the clean outlines among
     * the [shapes] draw, the largest first. Outlines that touch, overlap or
     * lie within 1 m of each other are 1 piece of land (Q72). An outline that
     * stands alone is suggested when it holds other areas or lines (Q69).
     * Names are never used to guess.
     */
    fun suggestFrom(shapes: List<DraftShape>): List<SuggestedOutline> {
        val others = ShapesByPlace(shapes.filter { it.uploaded !is PointShape })
        // A closed line that holds nothing may be an arrow or the frame of a note, so it is no land (A50).
        val land = outlinesDrawnBy(shapes).filter { it.isArea || it.holdsAnyOf(others) }
        return piecesOfLand(land)
            .mapNotNull { outlines ->
                val alone = outlines.singleOrNull()
                when {
                    alone == null -> joined(outlines)
                    alone.holdsAnyOf(others) -> SuggestedOutline(alone.name, alone.folder, alone.places, alone.area)
                    else -> null
                }
            }.sortedWith(compareByDescending<SuggestedOutline> { it.area.squareMetres }.thenBy { it.places.first() })
    }

    private fun joined(outlines: List<Outline>) =
        SuggestedOutline(
            name = null,
            folder = outlines.map { it.folder }.reduce(::sharedFolder),
            places = outlines.flatMap { it.places }.sorted(),
            area = Land(listOf(outerBoundaryOf(outlines))).area,
        )

    private fun sharedFolder(
        one: List<String>,
        other: List<String>,
    ) = one.zip(other).takeWhile { (a, b) -> a == b }.map { it.first }
}

/** A clean outline that a file draws, from the area or the lines at [places] (Q69, A44). */
internal class Outline(
    val name: String?,
    val folder: List<String>,
    val places: List<Int>,
    /** As the file draws it. */
    val drawn: AreaShape,
    val isArea: Boolean,
    /** After the automatic repairs. */
    val shape: AreaShape,
) {
    private val land by lazy { Enclosure(shape) }
    val area get() = land.area

    fun holdsAnyOf(others: ShapesByPlace) = others.near(shape).any { it.place !in places && land.holds(it.shape) }
}

/** Each clean outline that the [shapes] draw: an area, or lines of 1 folder that meet. */
internal fun outlinesDrawnBy(shapes: List<DraftShape>): List<Outline> {
    val byPlace = shapes.associateBy { it.place }
    val areas =
        shapes.mapNotNull { draft ->
            (draft.uploaded as? AreaShape)?.let { cleanOutline(draft, listOf(draft.place), it) }
        }
    val lines =
        shapes.filter { it.uploaded is LineShape }.groupBy { it.folder }.values.flatMap { lines ->
            joinedLines(lines).mapNotNull { cleanOutline(byPlace.getValue(it.places.first()), it.places, it.outer) }
        }
    return areas + lines
}

/** Null when a defect is left open after the automatic repairs, so that the outline is not clean (A44). */
private fun cleanOutline(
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
        isArea = first.uploaded is AreaShape,
        shape = check.repaired ?: drawn,
    )
}

/**
 * The outer boundary of land drawn as [outlines] that lie within 1 m of each
 * other (Q43, Q72). Land that they enclose and none of them covers stays a
 * hole, unless it is an error of drawing of up to 1 m² (A30).
 */
internal fun outerBoundaryOf(outlines: List<Outline>): AreaShape {
    val land = Land(outlines.map { it.shape })
    val boundary = land.plane.areasOf(land.pieces.maxBy { it.area }).single()
    val holes =
        boundary.holes.filter { land.plane.polygonOf(AreaShape(it)).area > DRAWING_ERROR }
    return AreaShape(boundary.outer, holes)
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
            val inside = polygon.interiorPoint
            pieces.query(inside.envelopeInternal).map { it as Polygon }.first { it.intersects(inside) }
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
