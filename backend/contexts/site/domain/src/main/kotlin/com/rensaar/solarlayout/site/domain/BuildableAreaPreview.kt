package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import org.locationtech.jts.geom.Geometry

/**
 * The land left to build on in 1 site revision with the default setbacks. It
 * is worked out each time and never stored, and it is not a design.
 */
data class BuildableAreaPreview(
    val area: Area,
    val shapes: List<AreaShape>,
) {
    companion object {
        /** The land inside the plots, less the boundary setback and less each obstacle with its setback. */
        fun of(
            revision: SiteRevision,
            rules: SetbackRules,
        ): BuildableAreaPreview {
            val land = Land(revision.plots.map { it.shape })
            val inside = land.insideSetback(rules.defaultForPlotBoundary())
            val taken =
                revision.obstacles
                    .map { it.withSetback(rules.defaultFor(it.facts.type), land.plane) }
                    .filter { it.intersects(inside) }
            val left = inside.without(union(taken))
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
