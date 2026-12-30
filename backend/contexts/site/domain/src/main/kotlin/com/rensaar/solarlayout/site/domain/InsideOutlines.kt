package com.rensaar.solarlayout.site.domain

/**
 * The places of the shapes inside each suggested outline that can be plots of
 * their own, in the file's order. The user cannot have an outline and 1 of
 * these as plots together (A162). An outline without 1 is left out.
 */
fun SiteImport.insideOutlines(): Map<SuggestedOutline, List<Int>> =
    insideOutlines(suggestedOutlines, ownShapes.filter { it.cannotBe(Mark.PLOT) == null })

/**
 * Those of the [shapes] inside each of these [outlines], also those that it is
 * joined from. No 2 outlines share land, so each shape is measured about once.
 */
internal fun SiteImport.insideOutlines(
    outlines: List<SuggestedOutline>,
    shapes: List<DraftShape>,
): Map<SuggestedOutline, List<Int>> {
    if (shapes.isEmpty()) return emptyMap()
    val byExtent = ShapesByPlace(shapes)
    return outlines
        .associateWith { outline ->
            val own = placeOf(outline)
            val parts = outline.places.toSet()
            val area = shapeOf(outline)
            val land by lazy { Enclosure(area) }
            byExtent
                .near(area)
                .filter { it.place != own && (it.place in parts || land.holds(it.shape)) }
                .map { it.place }
        }.filterValues { it.isNotEmpty() }
}
