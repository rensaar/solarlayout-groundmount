package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.index.strtree.STRtree

/** The outlines of a file, with those that are named as an obstacle apart from the [land] (Q124). */
internal data class LandAndObstacles(
    val land: List<Outline>,
    val obstacles: List<Outline>,
) {
    companion object {
        /**
         * A name such as "Land near the canal" may be the site's own. So the
         * largest of those with the word at the end is land when it is larger
         * than each other piece of land, once that is joined (A159).
         */
        fun of(
            outlines: List<Outline>,
            words: ObstacleWords,
        ): LandAndObstacles {
            val (obstacles, land) = outlines.partition { words.nameObstacle(it.name) }
            val largest = obstacles.filterNot { words.nameNoLand(it.name) }.maxByOrNull { it.area.squareMetres }
            val isLand =
                largest != null &&
                    OutlineSuggestions.landFrom(land).all {
                        it.outline.area.squareMetres < largest.area.squareMetres
                    }
            return if (isLand) {
                LandAndObstacles(land + largest, obstacles - largest)
            } else {
                LandAndObstacles(land, obstacles)
            }
        }
    }
}

/** Where the [obstacles] lie on the [land] of a file. */
internal class ObstaclesOnLand(
    land: List<Outline>,
    obstacles: List<Outline>,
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
            besideLand = obstacles
        } else {
            val together = Land(land.map { it.shape })
            val near = OutlinesOnPlane(obstacles, together.plane)
            val pieces = together.pieces.flatMap(together.plane::areasOf).mapNotNull { it.clearOrNull() }
            val onLand = pieces.flatMap(near::inside).toSet()
            val inHoles = land.flatMap { it.shape.holes }.flatMap { near.inside(AreaShape(it)) }.toSet()
            enclosed =
                pieces.mapNotNull { AreaShape(it.outer).clearOrNull() }.flatMap(near::inside).toSet() - onLand - inHoles
            besideLand = obstacles.filterNot { it in onLand }
        }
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
