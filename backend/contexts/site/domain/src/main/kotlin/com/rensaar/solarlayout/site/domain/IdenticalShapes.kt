package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.Envelope
import org.locationtech.jts.geom.Polygon

/**
 * Takes the shape for each plot and obstacle of the [current] revision that a
 * file draws in the same place again, on the [plane] that matching uses
 * (A106). A plot that lost land to another one is identical with that land
 * ([LandBefore]).
 */
internal class IdenticalShapes(
    private val current: SiteRevision,
    private val plane: LocalPlane,
) {
    private val samePlaces = SamePlaces(plane)
    private val before = LandBefore(current, plane)
    private val cleared = mutableMapOf<PlotId, AreaShape>()

    /** The match of each candidate that is 1 of the [lands], by its place. It joins the [plots] (A120). */
    fun takeFor(
        lands: List<LandId>,
        candidates: Candidates,
        plots: TakenPlots,
    ): MutableMap<Int, Match> {
        val matches = mutableMapOf<Int, Match>()
        val found = mutableMapOf<LandId, Polygon>()
        val taken = mutableSetOf<LandId>()

        fun take(find: (LandId, List<Candidate>) -> Candidate?) {
            for (id in lands.filter { it !in taken }) {
                val near = candidates.near(id, SamePlaces.METRES).filter { it.place !in matches && it.mayBe(id.mark) }
                val same = find(id, near) ?: continue
                matches[same.place] = Match(id)
                taken += id
                if (id is PlotId) plots.add(same, id)
                same.polygon?.let { found[id] = it }
            }
        }

        take { id, near -> near.firstOrNull { isSame(id, it) } }
        take { id, near ->
            if (id is PlotId) {
                near.smallest { shape, land ->
                    before.isPlot(id, land) &&
                        !near.haveLikelier(id, shape, land, matches.keys)
                }
            } else {
                null
            }
        }
        take { id, near ->
            val drawn = near.mapNotNull { it.polygon }
            if (id is PlotId) near.smallest { _, land -> before.isSmallRest(id, land, drawn, found) } else null
        }
        return matches
    }

    /** Whether the [candidate] has its corners where the plot or obstacle with this [id] has them. */
    fun isSame(
        id: LandId,
        candidate: Candidate,
    ): Boolean {
        val drawn = (if (id is PlotId) candidate.area else candidate.draft.shape) ?: return false
        return areSame(current.shapeOf(id), drawn, candidate) || isClearedOutline(id, drawn, candidate)
    }

    private fun areSame(
        shape: Shape,
        drawn: Shape,
        candidate: Candidate,
    ): Boolean {
        // A repair only takes land away, so a shape that reaches less far than the land is not the same.
        val reach = Envelope(candidate.extent).apply { expandBy(SamePlaces.METRES) }
        return shape.positions.all { reach.contains(plane.pointOf(it)) } && samePlaces.areSame(shape, drawn)
    }

    /**
     * Whether the joined outline [drawn] is this plot, saved before outlines
     * were cleared ([clear]). It may have had a hairline without land.
     */
    private fun isClearedOutline(
        id: LandId,
        drawn: Shape,
        candidate: Candidate,
    ) = id is PlotId &&
        candidate.draft.joinedFrom.isNotEmpty() &&
        areSame(cleared.getOrPut(id) { current.plot(id).shape.clear() }, drawn, candidate)

    /**
     * Whether 1 of these is more like the plot with this [id] than the [shape]
     * is, which draws the [land]. The shapes at the [matched] places are plots
     * already. A part of a joined outline counts only when each other part is
     * another plot: they are then plots that touch (A113). When a part is left
     * over, the plot was joined from it.
     */
    private fun List<Candidate>.haveLikelier(
        id: PlotId,
        shape: Candidate,
        land: Polygon,
        matched: Set<Int>,
    ): Boolean {
        val plot = plane.polygonOf(current.plot(id).shape)
        val alike = likeness(plot, land)
        val likelier =
            filter { it !== shape }
                .mapNotNull { other -> other.polygon?.let { other.place to likeness(plot, it) } }
                .filter { (_, likeness) -> likeness > alike }
                .sortedByDescending { (_, likeness) -> likeness }
        val (parts, others) = likelier.map { (place, _) -> place }.partition { it in shape.draft.joinedFrom }
        val drawn = associateBy { it.place }
        return others.isNotEmpty() ||
            parts.firstOrNull()?.let { part ->
                shape.draft.joinedFrom.all { it == part || it in matched || drawsOther(id, drawn[it]) }
            } ?: false
    }

    /** Whether the [shape] draws another plot than the 1 with this [id]. */
    private fun drawsOther(
        id: PlotId,
        shape: Candidate?,
    ) = shape?.polygon?.let { before.drawsOther(id, it) } ?: false

    /** The smallest area that [isPlot]: an outline around the plot and more land is larger than the plot itself. */
    private fun List<Candidate>.smallest(isPlot: (Candidate, Polygon) -> Boolean) =
        mapNotNull { shape -> shape.polygon?.let { shape to it } }
            .sortedBy { (_, land) -> land.area }
            .firstOrNull { (shape, land) -> isPlot(shape, land) }
            ?.first
}
