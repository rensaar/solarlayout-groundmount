package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import org.locationtech.jts.geom.Geometry
import org.locationtech.jts.geom.prep.PreparedGeometryFactory

/**
 * The land left to build on in 1 site revision, or in a draft as it would be
 * saved, with the site's setbacks. It is worked out each time and never
 * stored, and it is not a design (Q5, Q103, Q120).
 */
data class BuildableAreaPreview(
    val area: Area,
    val shapes: List<AreaShape>,
) {
    companion object {
        fun of(
            revision: SiteRevision,
            rules: SetbackRules,
        ) = of(
            revision.plots.map { KeptPlot(it.shape, revision.setbackOf(it, rules)) },
            revision.obstacles.map { KeptObstacle(it.shape, it.facts, rules.setbackOf(it)) },
        )

        /** The same for the [land] that a draft gives to the site when it is confirmed. */
        fun of(
            land: ConfirmedLand,
            rules: SetbackRules,
        ) = of(
            land.plots.map { KeptPlot(it.shape, rules.ofPlot(it.ownSetback, land.plotSetback)) },
            land.obstacles.map { KeptObstacle(it.shape, it.facts, rules.ofObstacle(it.ownSetback, it.facts.type)) },
        )

        /** The land inside the plots, less the setback of each plot and less each obstacle with its setback. */
        private fun of(
            plots: List<KeptPlot>,
            obstacles: List<KeptObstacle>,
        ): BuildableAreaPreview {
            val land = Land(plots.map { it.shape })
            val inside = land.insideSetbacks(plots.map { it.setback.distance })
            val widened = obstacles.map { it.widenedOn(land.plane) }
            // Obstacles are joined the exact way: 14,000 of them take a third of the time that the grid takes.
            val left = Overlay.OnGrid.without(inside, union(widened.meeting(inside)))
            return BuildableAreaPreview(Area(left.area), land.plane.areasOf(left))
        }
    }
}

private class KeptPlot(
    val shape: AreaShape,
    val setback: SiteSetback,
)

private class KeptObstacle(
    val shape: Shape,
    val facts: ObstacleFacts,
    val setback: SiteSetback,
) {
    /** Its shape, widened by its setback and by half its width or canopy width, if it has one (Q98). */
    fun widenedOn(plane: LocalPlane): Geometry {
        val halfWidth = (facts.width ?: facts.canopyWidth ?: Length(0.0)) * HALF
        return plane.geometryOf(shape).grown((setback.distance + halfWidth).metres)
    }

    private companion object {
        const val HALF = 0.5
    }
}

/**
 * The preview of this draft, as it would be saved now. Fails as
 * [SiteImport.confirm] does when it could not be saved, because another
 * number than the one after saving would mislead (A154).
 */
fun SiteImport.buildableAreaPreview(
    currentRevision: Int?,
    startedFrom: SiteRevision?,
    rules: SetbackRules,
    limit: AreaLimit,
): BuildableAreaPreview = BuildableAreaPreview.of(landToSave(currentRevision, startedFrom, rules, limit), rules)

/**
 * Those of these shapes that meet the [land]. It is prepared once, so each
 * shape is compared only with the edges near it: n shapes and m corners take
 * about (n + m) log m, not n times m.
 */
internal fun List<Geometry>.meeting(land: Geometry): List<Geometry> =
    PreparedGeometryFactory.prepare(land).let { filter(it::intersects) }
