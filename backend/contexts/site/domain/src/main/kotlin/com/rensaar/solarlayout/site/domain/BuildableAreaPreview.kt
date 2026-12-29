package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import org.locationtech.jts.geom.Geometry
import org.locationtech.jts.geom.prep.PreparedGeometryFactory

/**
 * The land left to build on in 1 site revision with the site's setbacks. It
 * is worked out each time and never stored, and it is not a design (Q5, Q103).
 */
data class BuildableAreaPreview(
    val area: Area,
    val shapes: List<AreaShape>,
) {
    companion object {
        /** The land inside the plots, less the setback of each plot and less each obstacle with its setback. */
        fun of(
            revision: SiteRevision,
            rules: SetbackRules,
        ): BuildableAreaPreview {
            val land = Land(revision.plots.map { it.shape })
            val inside = land.insideSetbacks(revision.plots.map { revision.setbackOf(it, rules).distance })
            val widened = revision.obstacles.map { it.withSetback(rules.setbackOf(it).distance, land.plane) }
            // Obstacles are joined the exact way: 14,000 of them take a third of the time that the grid takes.
            val left = Overlay.OnGrid.without(inside, union(widened.meeting(inside)))
            return BuildableAreaPreview(Area(left.area), land.plane.areasOf(left))
        }

        /** An obstacle's shape, widened by its setback and by half its width or canopy width, if it has one (Q98). */
        private fun Obstacle.withSetback(
            setback: Length,
            plane: LocalPlane,
        ): Geometry {
            val halfWidth = (facts.width ?: facts.canopyWidth ?: Length(0.0)) * HALF
            return plane.geometryOf(shape).grown((setback + halfWidth).metres)
        }

        private const val HALF = 0.5
    }
}

/**
 * Those of these shapes that meet the [land]. It is prepared once, so each
 * shape is compared only with the edges near it: n shapes and m corners take
 * about (n + m) log m, not n times m.
 */
internal fun List<Geometry>.meeting(land: Geometry): List<Geometry> =
    PreparedGeometryFactory.prepare(land).let { filter(it::intersects) }
