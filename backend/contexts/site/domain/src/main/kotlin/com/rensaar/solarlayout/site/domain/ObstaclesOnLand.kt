package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.index.strtree.STRtree

/** Where the [obstacles], which the [words] name so, lie on the [land] of a file (Q124). */
internal class ObstaclesOnLand(
    land: List<Outline>,
    obstacles: List<Outline>,
    private val words: ObstacleWords,
) {
    /**
     * Those with land all around them, so that they lie inside its outer
     * boundary. That land is the plot's (Q125). A hole that the file draws in
     * its land is not, whatever lies in it (Q30).
     */
    val enclosed: Set<Outline>

    /** Those that do not lie on the land. The user may want 1 of them as a plot. */
    val besideLand: List<Outline>

    init {
        if (land.isEmpty() || obstacles.isEmpty()) {
            enclosed = emptySet()
            besideLand = obstacles.withoutInner()
        } else {
            val together = Land(land.map { it.shape })
            val near = OutlinesOnPlane(obstacles, together.plane)
            val pieces = together.pieces.flatMap(together.plane::areasOf).mapNotNull { it.clearOrNull() }
            val onLand = pieces.flatMap(near::inside).toSet()
            val inHoles = land.flatMap { it.shape.holes }.flatMap { near.inside(AreaShape(it)) }.toSet()
            enclosed =
                pieces.mapNotNull { AreaShape(it.outer).clearOrNull() }.flatMap(near::inside).toSet() - onLand - inHoles
            besideLand = obstacles.filterNot { it in onLand }.withoutInner()
        }
    }

    /** Without those inside a larger one that may be land, because it only ends with the word (Q76). */
    private fun List<Outline>.withoutInner(): List<Outline> {
        if (size < 2) return this
        val near = OutlinesOnPlane(this, LocalPlane.centredOn(map { it.shape }))
        val inner = mutableSetOf<Outline>()
        for (outer in sortedByDescending { it.area.squareMetres }) {
            if (outer !in inner && !words.nameNoLand(outer.name)) inner += near.inside(outer.shape) - outer
        }
        return filterNot { it in inner }
    }
}

/** The [outlines], found by where they lie on the [plane]. */
private class OutlinesOnPlane(
    outlines: List<Outline>,
    private val plane: LocalPlane,
) {
    private val index = STRtree().apply { outlines.forEach { insert(extentOf(it.shape), it) } }

    /** Those that lie inside this [area]. */
    fun inside(area: AreaShape): List<Outline> {
        val near = index.query(extentOf(area)).map { it as Outline }
        if (near.isEmpty()) return emptyList()
        val land = Enclosure(area)
        return near.filter { land.holds(it.shape) }
    }

    private fun extentOf(area: AreaShape) = plane.polygonOf(area).envelopeInternal
}
