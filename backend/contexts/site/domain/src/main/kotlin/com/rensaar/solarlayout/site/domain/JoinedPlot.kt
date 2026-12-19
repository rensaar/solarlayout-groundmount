package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length

/**
 * For each plot joined from points, by its place, the distance from its
 * last point back to its first, where it is closed at any distance (A18).
 */
fun SiteImport.closingLengths(): Map<Int, Length> {
    val points = shapes.filter { it.uploaded is PointShape }.map { it.place }.toSet()
    return shapes
        .filter { it.joinedFrom.isNotEmpty() && it.joinedFrom.first() in points }
        .associate { it.place to it.closingLength() }
}

/** The distance from the last point of a plot joined from points back to its first. */
private fun DraftShape.closingLength(): Length {
    val corners = (uploaded as AreaShape).outer
    val plane = LocalPlane.centredOn(listOf(uploaded))
    return Length(plane.pointOf(corners[corners.size - 2]).distance(plane.pointOf(corners.first())))
}
