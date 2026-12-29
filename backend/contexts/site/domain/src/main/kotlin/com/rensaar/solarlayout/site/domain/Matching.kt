package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.algorithm.distance.DiscreteHausdorffDistance
import org.locationtech.jts.geom.Envelope
import org.locationtech.jts.geom.Geometry

/**
 * Finds which draft shape is which plot or obstacle of the [current]
 * revision, and takes each clear match (A106). An identical shape comes
 * first, and then the likeliest ([LikeliestShapes]). No plot or obstacle is
 * matched by 2 shapes of the file. An obstacle added by hand that the draft
 * holds beside them keeps its own match ([reviewed]).
 */
internal class Matching(
    private val current: SiteRevision,
) {
    val plane = LocalPlane(current.centroid)
    private val samePlaces = SamePlaces(plane)

    /** The [shapes] of a file matched, and after them each of the joined [outlines] that was taken as a plot. */
    fun match(
        shapes: List<DraftShape>,
        outlines: List<DraftShape>,
    ): List<DraftShape> {
        val matches = likeliest(current.landIds, shapes + outlines)
        return (shapes + outlines.filter { it.place in matches })
            .map { shape -> matches[shape.place]?.let { shape.matchedAs(it, current) } ?: shape }
            .numbered()
    }

    /** What becomes of the plot or obstacle with this [id] when [draft] replaces it. */
    fun changeOf(
        id: LandId,
        draft: DraftShape,
    ): Change {
        val corrected = corrections(id, draft)
        val kind = if (corrected.isEmpty()) ChangeKind.UNCHANGED else ChangeKind.CORRECTED
        val change = Change(kind, id.mark, draft.name, id, draft.place, corrected)
        if (id !is PlotId || Correction.SHAPE !in corrected) return change
        return change.copy(
            areaBefore = current.plot(id).area,
            areaAfter = draft.plotShape?.let { Area(plane.polygonOf(it).area) },
        )
    }

    /** Whether the [draft] has its corners where the plot or obstacle with this [id] has them. */
    fun isSameShape(
        id: LandId,
        draft: DraftShape,
    ) = isIdentical(id, onPlane(draft))

    /** What is different about the plot or obstacle with this [id] when [draft] replaces it. */
    fun corrections(
        id: LandId,
        draft: DraftShape,
    ): Set<Correction> =
        setOfNotNull(
            Correction.SHAPE.takeUnless { isSameShape(id, draft) },
            Correction.NAME.takeIf { draft.name != current.nameOf(id) },
            Correction.FACTS.takeIf { id is ObstacleId && draft.facts != current.obstacle(id).facts },
            Correction.SETBACK.takeIf { draft.ownSetback != current.ownSetbackOf(id) },
        )

    /**
     * The pieces of each plot, the largest first: the shape that it is
     * in [plots], and each of the [others] that covers land which that shape no
     * longer does, unless it lies inside another piece, such as a pond (A35).
     */
    fun pieces(
        plots: Map<PlotId, DraftShape>,
        others: List<DraftShape>,
    ): Map<PlotId, List<Piece>> {
        val candidates = candidatesOf(others.map(::onPlane).filter { it.isOnPlane })
        return plots.mapValues { (id, shape) ->
            val matched = onPlane(shape)
            val kept = matched.polygon
            if (kept == null || isIdentical(id, matched)) return@mapValues emptyList()
            val land = plane.polygonOf(current.plot(id).shape)
            val lost = land.without(kept)
            val pieces =
                candidates.near(id, 0.0).filter { piece -> piece.polygon?.let { sharedLand(lost, it) } != null } +
                    matched
            pieces
                .sortedWith(compareByDescending<Candidate> { it.polygon?.area }.thenBy { it !== matched })
                .withoutThoseInside(matched)
                .map { it.pieceOf(land, isMatched = it === matched) }
        }
    }

    /**
     * The match of each of the [shapes] that is 1 of the [lands], by its
     * place. The [held] shapes are plots already, and the [loose] ones may be
     * pieces of a split plot.
     */
    fun likeliest(
        lands: List<LandId>,
        shapes: List<DraftShape>,
        loose: List<DraftShape> = emptyList(),
        held: List<DraftShape> = emptyList(),
    ): Map<Int, Match> {
        val free = shapes.map(::onPlane).filter { it.isOnPlane }
        val plots = TakenPlots(held.map(::onPlane))
        val candidates = candidatesOf(free)
        val matches = identical(lands, candidates, plots)
        val pieces =
            if (loose.isEmpty()) candidates else candidatesOf(free + loose.map(::onPlane).filter { it.isOnPlane })
        LikeliestShapes(current, plane, matches, plots).takeFor(lands, candidates, pieces, shapes.places)
        return matches
    }

    /**
     * The match of each candidate that is identical to 1 of the [lands], by its
     * place. It joins the [plots] (A120). A plot that lost land to another one
     * is identical with that land ([LandBefore]).
     */
    private fun identical(
        lands: List<LandId>,
        candidates: Candidates,
        plots: TakenPlots,
    ): MutableMap<Int, Match> {
        val matches = mutableMapOf<Int, Match>()
        val before = LandBefore(current, plane)

        fun take(
            ids: List<LandId>,
            find: (LandId, List<Candidate>) -> Candidate?,
        ) = ids.filter { id ->
            val near = candidates.near(id, SamePlaces.METRES).filter { it.place !in matches && it.mayBe(id.mark) }
            val same = find(id, near) ?: return@filter true
            matches[same.place] = Match(id)
            if (id is PlotId) plots.add(same)
            false
        }

        val others = take(lands) { id, near -> near.firstOrNull { isIdentical(id, it) } }
        // An outline around the plot and more land is larger than the plot itself.
        take(others.filterIsInstance<PlotId>()) { id, near ->
            near.filter { it.polygon?.let { drawn -> before.isPlot(id as PlotId, drawn) } == true }.minByOrNull {
                it.polygon?.area
                    ?: 0.0
            }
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
        // A repair only takes land away, so a shape that reaches less far than the land is not the same.
        val reach = Envelope(candidate.extent).apply { expandBy(SamePlaces.METRES) }
        if (!shape.positions.all { reach.contains(plane.pointOf(it)) }) return false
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

internal val List<DraftShape>.places get() = map { it.place }.toSet()

/** The shapes with the places that their order gives them. */
private fun List<DraftShape>.numbered() =
    mapIndexed { i, shape -> if (shape.place == i + 1) shape else shape.copy(place = i + 1) }

/** The shapes with [shape] in its place. */
internal fun List<DraftShape>.with(shape: DraftShape) = with(listOf(shape))

internal fun List<DraftShape>.with(changed: List<DraftShape>): List<DraftShape> {
    val byPlace = changed.associateBy { it.place }
    return map { byPlace[it.place] ?: it }
}

/**
 * This shape with a [match], marked as what it is in the [current] revision,
 * with its name, its facts and its own setback (A126).
 */
internal fun DraftShape.matchedAs(
    match: Match,
    current: SiteRevision,
): DraftShape =
    when (val id = match.id) {
        is PlotId -> {
            markedAs(Mark.PLOT).copy(
                match = match,
                name = current.plot(id).name,
                ownSetback = current.ownSetbackOf(id),
            )
        }

        is ObstacleId -> {
            val obstacle = current.obstacle(id)
            val facts = obstacle.facts
            markedAs(Mark.OBSTACLE)
                .withFacts(DraftFacts(facts.type, facts.height, facts.width, facts.canopyWidth))
                .copy(match = match, name = obstacle.name, ownSetback = obstacle.ownSetback)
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
