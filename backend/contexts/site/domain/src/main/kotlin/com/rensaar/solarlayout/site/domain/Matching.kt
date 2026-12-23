package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.algorithm.distance.DiscreteHausdorffDistance
import org.locationtech.jts.geom.Geometry

/**
 * Finds which draft shape is which plot or obstacle of the [current]
 * revision. An identical shape matches by itself. For the others it only
 * proposes 1 shape, and the user decides. No plot or obstacle is ever
 * matched by 2 shapes of the file. An obstacle added by hand that the draft
 * holds beside them keeps its own match ([reviewed]).
 */
internal class Matching(
    private val current: SiteRevision,
) {
    private val plane = LocalPlane(current.centroid)
    private val samePlaces = SamePlaces(plane)
    private val proposals = Proposals(current, plane)

    /** Matches each of the [shapes] that has no match yet. */
    fun match(shapes: List<DraftShape>): List<DraftShape> = assign(shapes, shapes.filter { it.match == null })

    /**
     * Matches the shape at [place] again, because its boundary changed. What
     * the user confirmed stays. With the areas that nobody has marked, it may
     * now cover enough of a plot that the largest of them is proposed (Q67).
     */
    fun rematch(
        shapes: List<DraftShape>,
        place: Int,
    ): List<DraftShape> {
        val shape = shapes.first { it.place == place }
        if (shape.match?.state == MatchState.CONFIRMED) return shapes
        val free = shape.copy(match = null)
        val loose = shapes.filter { it.place != place && it.isLooseArea }
        return assign(shapes.with(free), listOf(free), loose)
    }

    /** What is different about the plot or obstacle with this [id] when [draft] replaces it. */
    fun corrections(
        id: LandId,
        draft: DraftShape,
    ): Set<Correction> =
        setOfNotNull(
            Correction.SHAPE.takeUnless { isIdentical(id, onPlane(draft)) },
            Correction.NAME.takeIf { draft.name != current.nameOf(id) },
            Correction.FACTS.takeIf { id is ObstacleId && draft.facts != current.obstacle(id).facts },
        )

    /**
     * The pieces of each plot, the largest first: its [corrected] shape, and
     * each of the [others] that covers land which the corrected shape no
     * longer does, unless it lies inside another piece, such as a pond (A35).
     */
    fun pieces(
        corrected: Map<PlotId, DraftShape>,
        others: List<DraftShape>,
    ): Map<PlotId, List<Piece>> {
        val candidates = candidatesOf(others.map(::onPlane).filter { it.isOnPlane })
        return corrected.mapValues { (id, shape) ->
            val matched = onPlane(shape)
            val kept = matched.polygon ?: return@mapValues emptyList()
            val land = plane.polygonOf(current.plot(id).shape)
            val lost = landWithout(land, kept)
            val pieces =
                candidates.near(id, 0.0).filter { piece -> piece.polygon?.let { sharedLand(lost, it) } != null } +
                    matched
            pieces
                .sortedWith(compareByDescending<Candidate> { it.polygon?.area }.thenBy { it !== matched })
                .withoutThoseInside(matched)
                .map { it.pieceOf(land, isMatched = it === matched) }
        }
    }

    private fun assign(
        shapes: List<DraftShape>,
        free: List<DraftShape>,
        loose: List<DraftShape> = emptyList(),
    ): List<DraftShape> {
        val freed = free.map(::onPlane).filter { it.isOnPlane }
        val candidates = candidatesOf(freed)
        val pieces =
            if (loose.isEmpty()) {
                candidates
            } else {
                candidatesOf(freed + loose.map(::onPlane).filter { it.isOnPlane })
            }
        val fromFile = shapes.filter { it.origin == Origin.FILE }
        val settled = fromFile.mapNotNull { it.match }.filter { it.state != MatchState.PROPOSED }.map { it.id }
        val lands = current.landIds - settled.toSet()
        val matches = identical(lands, candidates)
        val open = lands - fromFile.mapNotNull { it.match?.id }.toSet()
        proposals.addTo(matches, open, pieces, free.map { it.place }.toSet())
        val taken = matches.values.map { it.id }.toSet()
        return shapes.map { shape ->
            val match = matches[shape.place]
            when {
                match != null -> shape.matchedAs(match, current)
                shape.origin == Origin.FILE && shape.match?.id in taken -> shape.copy(match = null)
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

    private fun onPlane(draft: DraftShape) = Candidate(draft, plane)

    private fun candidatesOf(all: List<Candidate>) = Candidates(all, current, plane)

    private fun isIdentical(
        id: LandId,
        candidate: Candidate,
    ): Boolean {
        val shape = current.shapeOf(id)
        val drawn = if (id is PlotId) candidate.area else candidate.draft.shape
        return drawn != null && samePlaces.areSame(shape, drawn)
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

/** The draft without a match for this [id], which another shape takes. An obstacle added by hand stays what it is. */
internal fun List<DraftShape>.releasing(id: LandId) =
    map { if (it.origin == Origin.FILE && it.match?.id == id) it.copy(match = null) else it }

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
            markedAs(Mark.OBSTACLE)
                .withFacts(DraftFacts(facts.type, facts.height, facts.width, facts.canopyWidth))
                .copy(match = match, name = obstacle.name)
        }
    }
}

/** The shape as a piece of a plot with this [land]. */
private fun Candidate.pieceOf(
    land: Geometry,
    isMatched: Boolean,
) = Piece(
    place = place,
    name = draft.name,
    area = checkNotNull(area).measured(),
    share = shareOf(land, checkNotNull(polygon)),
    isMatched = isMatched,
    mark = draft.mark,
)

/** Without each area that lies inside a larger one, the largest first. The [matched] one always stays. */
private fun List<Candidate>.withoutThoseInside(matched: Candidate): List<Candidate> {
    // A file may draw a piece as a closed line, so its land is the area it would have as a plot.
    val areas = map { checkNotNull(it.area) }
    val enclosures = areas.map(::Enclosure)
    return filterIndexed { index, piece ->
        piece === matched || enclosures.take(index).none { it.holds(areas[index]) }
    }
}
