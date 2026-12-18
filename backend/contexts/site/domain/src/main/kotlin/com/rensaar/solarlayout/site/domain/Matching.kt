package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.algorithm.distance.DiscreteHausdorffDistance
import org.locationtech.jts.geom.Coordinate
import org.locationtech.jts.geom.Envelope
import org.locationtech.jts.geom.Geometry
import org.locationtech.jts.geom.Polygon
import org.locationtech.jts.index.strtree.STRtree

/**
 * Finds which draft shape is which plot or obstacle of the [current]
 * revision. An identical shape matches by itself. For the others it only
 * proposes 1 shape, and the user decides. No plot or obstacle is ever
 * matched by 2 shapes.
 */
internal class Matching(
    private val current: SiteRevision,
) {
    private val plane = LocalPlane(current.centroid)
    private val samePlaces = SamePlaces(plane)

    /** Matches each of the [shapes] that has no match yet. */
    fun match(shapes: List<DraftShape>): List<DraftShape> = assign(shapes, shapes.filter { it.match == null })

    /** Matches the shape at [place] again, because its boundary changed. What the user confirmed stays. */
    fun rematch(
        shapes: List<DraftShape>,
        place: Int,
    ): List<DraftShape> {
        val shape = shapes.first { it.place == place }
        if (shape.match?.state == MatchState.CONFIRMED) return shapes
        val free = shape.copy(match = null)
        return assign(shapes.with(free), listOf(free))
    }

    /** What is different about the plot or obstacle with this [id] when [draft] replaces it. */
    fun corrections(
        id: LandId,
        draft: DraftShape,
    ): Set<Correction> =
        setOfNotNull(
            Correction.SHAPE.takeUnless { isIdentical(id, Candidate(draft)) },
            Correction.NAME.takeIf { draft.name != current.nameOf(id) },
            Correction.FACTS.takeIf { id is ObstacleId && draft.facts != current.obstacle(id).facts },
        )

    /**
     * For each plot, the places of the [loose] areas that cover land which
     * its [corrected] shape no longer does.
     */
    fun pieces(
        corrected: Map<PlotId, DraftShape>,
        loose: List<DraftShape>,
    ): Map<PlotId, List<Int>> {
        val candidates = Candidates(loose.map(::Candidate).filter { it.isOnPlane })
        return corrected.mapValues { (id, shape) ->
            val kept = Candidate(shape).polygon ?: return@mapValues emptyList()
            val lost = landWithout(plane.polygonOf(current.plot(id).shape), kept)
            candidates.near(id, 0.0).filter { it.covers(lost) }.map { it.place }
        }
    }

    private fun Candidate.covers(land: Geometry) = polygon?.let { sharedLand(land, it) } != null

    private fun assign(
        shapes: List<DraftShape>,
        free: List<DraftShape>,
    ): List<DraftShape> {
        val candidates = Candidates(free.map(::Candidate).filter { it.isOnPlane })
        val settled = shapes.mapNotNull { it.match }.filter { it.state != MatchState.PROPOSED }.map { it.id }
        val lands = current.landIds - settled.toSet()
        val matches = identical(lands, candidates)
        matches.propose(lands - shapes.mapNotNull { it.match?.id }.toSet(), candidates)
        val taken = matches.values.map { it.id }.toSet()
        return shapes.map { shape ->
            val match = matches[shape.place]
            when {
                match != null -> shape.matchedAs(match, current)
                shape.match?.id in taken -> shape.copy(match = null)
                else -> shape
            }
        }
    }

    /** The match of each candidate that is identical to 1 of the [lands], by its place. */
    private fun identical(
        lands: List<LandId>,
        candidates: Candidates,
    ): MutableMap<Int, Match> {
        val matches = mutableMapOf<Int, Match>()
        for (id in lands) {
            candidates
                .near(id, SamePlaces.METRES)
                .firstOrNull { it.place !in matches && isIdentical(id, it) }
                ?.let { matches[it.place] = Match(id, MatchState.IDENTICAL) }
        }
        return matches
    }

    /** Proposes a candidate for each of the [lands] without 1, the likest first, and plots before obstacles. */
    private fun MutableMap<Int, Match>.propose(
        lands: List<LandId>,
        candidates: Candidates,
    ) {
        val held = values.map { it.id }.toMutableSet()
        val (plots, obstacles) = lands.filter { it !in held }.partition { it is PlotId }
        for (ids in listOf(plots, obstacles)) {
            val proposals = ids.flatMap { id -> candidates.near(id, NEAR).mapNotNull { proposal(id, it) } }
            for (proposal in proposals.sortedByDescending { it.likeness }) {
                if (proposal.place !in this && held.add(proposal.id)) {
                    this[proposal.place] = Match(proposal.id, MatchState.PROPOSED)
                }
            }
        }
    }

    /** The candidate at [place] may be this plot or obstacle. The higher its [likeness], the likelier. */
    private class Proposal(
        val id: LandId,
        val place: Int,
        val likeness: Double,
    )

    /** How like the plot or obstacle the candidate is; null when it cannot be it. */
    private fun proposal(
        id: LandId,
        candidate: Candidate,
    ): Proposal? {
        // A shape that cannot be what the land is, such as 1 that can only be left out, is never proposed (Q56).
        if (id.mark !in candidate.draft.marks) return null
        val shape = current.shapeOf(id)
        val uploaded = candidate.draft.uploaded
        val likeness =
            when {
                shape is AreaShape && (id is PlotId || uploaded is AreaShape) -> {
                    candidate.polygon?.let { sharedLand(plane.polygonOf(shape), it)?.squareMetres }
                }

                shape is AreaShape || shape::class != uploaded::class || candidate.draft.joinedFrom.isNotEmpty() -> {
                    null
                }

                else -> {
                    plane.apart(shape, uploaded).takeIf { it <= NEAR }?.let { -it }
                }
            }
        return likeness?.let { Proposal(id, candidate.place, it) }
    }

    private fun isIdentical(
        id: LandId,
        candidate: Candidate,
    ): Boolean {
        val shape = current.shapeOf(id)
        val drawn = if (id is PlotId) candidate.area else candidate.draft.shape
        return drawn != null && samePlaces.areSame(shape, drawn)
    }

    /** A draft shape on the plane. */
    private inner class Candidate(
        val draft: DraftShape,
    ) {
        val place = draft.place

        /** The area it would have as a plot, which for a line is the boundary it draws. */
        val area by lazy { draft.markedAs(Mark.PLOT).plotShape }
        val polygon: Polygon? by lazy { area?.let(plane::polygonOf) }
        val extent = Envelope().apply { draft.shape.positions.forEach { expandToInclude(plane.pointOf(it)) } }

        /** False for a shape a quarter of the earth away, which has no place on the plane. */
        val isOnPlane get() = extent.diameter.isFinite()
    }

    /** The candidates, found by where they lie. */
    private inner class Candidates(
        all: List<Candidate>,
    ) {
        private val index = STRtree().apply { all.forEach { insert(it.extent, it) } }

        fun near(
            id: LandId,
            metres: Double,
        ): List<Candidate> {
            val extent = Envelope()
            current.shapeOf(id).positions.forEach { extent.expandToInclude(plane.pointOf(it)) }
            extent.expandBy(metres)
            return index.query(extent).map { it as Candidate }.sortedBy { it.place }
        }
    }

    companion object {
        /** How far a corrected line or point may have moved, in metres (Q39). */
        const val NEAR = 10.0
    }
}

/** How far apart 2 shapes lie on this plane, in metres: for 2 lines, the largest distance between them. */
internal fun LocalPlane.apart(
    shape: Shape,
    other: Shape,
): Double = DiscreteHausdorffDistance.distance(geometryOf(shape), geometryOf(other))

/** The draft without a match for this [id], which another shape takes. */
internal fun List<DraftShape>.releasing(id: LandId) = map { if (it.match?.id == id) it.copy(match = null) else it }

/** The shapes with [shape] in its place. */
internal fun List<DraftShape>.with(shape: DraftShape) = with(listOf(shape))

internal fun List<DraftShape>.with(changed: List<DraftShape>): List<DraftShape> {
    val byPlace = changed.associateBy { it.place }
    return map { byPlace[it.place] ?: it }
}

/**
 * This shape with a [match]. Unless it is only proposed, the shape is also
 * marked as what it is in the [current] revision, with its name and facts.
 */
internal fun DraftShape.matchedAs(
    match: Match,
    current: SiteRevision,
): DraftShape {
    if (match.state == MatchState.PROPOSED) return copy(match = match)
    return when (val id = match.id) {
        is PlotId -> {
            markedAs(Mark.PLOT).copy(match = match, name = current.plot(id).name)
        }

        is ObstacleId -> {
            val obstacle = current.obstacle(id)
            val facts = obstacle.facts
            val width = facts.width.takeIf { uploaded is LineShape }
            markedAs(Mark.OBSTACLE)
                .copy(match = match, name = obstacle.name, type = facts.type, height = facts.height, width = width)
        }
    }
}
