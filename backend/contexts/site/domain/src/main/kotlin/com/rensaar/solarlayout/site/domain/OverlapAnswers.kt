package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.Geometry

/** What the user can do with 2 plots that overlap (Q112). */
enum class OverlapAnswerKind {
    /** 1 of them keeps the land that they share. */
    KEEP,

    /** They become 1 plot. */
    JOIN,

    /** 1 of them is left out, which needs a land file (A142). */
    LEAVE_OUT,
}

/** A plot as it is after an answer. The [place] is null for a joined plot, which gets it with the change. */
data class PlotAfterAnswer(
    val place: Int?,
    val shape: AreaShape,
) {
    val area: Area get() = shape.measured()
}

/** 1 answer for 2 plots that overlap, and what they become with it (Q122). */
data class OverlapAnswer(
    val kind: OverlapAnswerKind,
    /** The plot that keeps the land, the larger one of 2 that are joined, or the one that is left out. */
    val place: Int,
    /** Whether the draft has the 2 plots this way now. */
    val appliesNow: Boolean,
    val plots: List<PlotAfterAnswer>,
    /** Those of the 2 that are left out by the answer. */
    val gone: List<Int>,
)

/**
 * The [answers] that the user can give for the plots at 2 [places], in the
 * order to offer them, with all the [land] that they share.
 */
data class OverlapAnswers(
    val places: List<Int>,
    val land: List<AreaShape>,
    val area: Area,
    /** Those of the 2 that cannot keep the land, because the other one would be cut in 2 (A138). */
    val cannotKeep: List<Int>,
    val answers: List<OverlapAnswer>,
    /** The 1 that lies inside the other as the file draws both, or null (A164). */
    val inside: Int?,
)

/**
 * The possible answers for the plots at these 2 places, against the [current]
 * revision that the draft started from. Nothing changes in the draft.
 */
fun SiteImport.overlapAnswers(
    one: Int,
    other: Int,
    current: SiteRevision?,
): OverlapAnswers {
    refuseClosed()
    val all = DrawnPlots.of(plotsToCompare)
    val pair = all.pairs.find { it.places.toSet() == setOf(one, other) }
    refuseUnless(pair != null, Refusal.PLOTS_DO_NOT_OVERLAP)
    return PossibleAnswers(this, all, checkNotNull(pair), current).all()
}

/**
 * Works out each answer for a [pair] with the rules of the change itself. The
 * plots are measured once. After that, only those that hang together with the
 * pair are solved again for each answer.
 */
private class PossibleAnswers(
    private val import: SiteImport,
    private val all: DrawnPlots,
    private val pair: OverlappingPlots,
    private val current: SiteRevision?,
) {
    private val places = pair.places.toSet()
    private val near = all.around(places)
    private val now = near.solved(import.sharedLandAnswers).overlaps.filter { it.places == pair.places }
    private val largestFirst = all.largestFirst(pair)

    /** The plot that has the land today first, and then the larger one. */
    private val keepers =
        current?.let { LandOfNow(near, it, LandLeft(near)).holderOf(pair) }.let { holder ->
            largestFirst.sortedByDescending { it == holder }
        }

    /** The plot that keeps all that the 2 share now; null while something is to be solved. */
    private val keeperNow = now.map { it.keptBy }.distinct().singleOrNull()

    fun all(): OverlapAnswers {
        refuseUnless(now.isNotEmpty(), Refusal.PLOTS_DO_NOT_OVERLAP)
        val kept = keepers.associateWith(::keptBy)
        val offered = kept.values.filterNotNull() + joined() + leftOut()
        return OverlapAnswers(
            places = pair.places,
            land = now.flatMap { it.land },
            area = Area(now.sumOf { it.area.squareMetres }),
            cannotKeep = pair.places.filter { kept[it] == null },
            answers = offered.withoutTheSameLand().map { it.answer },
            inside = inside(),
        )
    }

    private fun inside(): Int? {
        val (larger, smaller) = largestFirst.map(all.drawn::getValue)
        return largestFirst.last().takeIf { Overlay.OnGrid.without(smaller, larger).area <= DRAWING_ERROR }
    }

    /** Null when the plot at [keeper] cannot keep the land. */
    private fun keptBy(keeper: Int): Possible? {
        val answer = SharedLandAnswer(keeper, pair.without(keeper))
        val solved = near.solved(import.sharedLandAnswers.with(answer, inPlace = now.any(Overlap::isAnswered)))
        if (solved.overlaps.none { it.isAnswered(answer) }) return null
        return possible(OverlapAnswerKind.KEEP, keeper, solved, near.plots.filter { it.place in places })
    }

    private fun joined(): Possible {
        val after = import.withJoined(places, current)
        val joined = after.shapes.last()
        val plots = all.without(places).plus(joined).around(setOf(joined.place))
        return possible(
            OverlapAnswerKind.JOIN,
            largestFirst.first(),
            plots.solved(after.sharedLandAnswers),
            listOf(joined),
        )
    }

    /** The smaller one first. */
    private fun leftOut(): List<Possible> {
        if (import.source.editedFrom != null) return emptyList()
        return largestFirst.reversed().map { place ->
            val plots = all.without(setOf(place)).around(places - place)
            possible(
                OverlapAnswerKind.LEAVE_OUT,
                place,
                plots.solved(import.sharedLandAnswers),
                plots.plots.filter { it.place in places },
            )
        }
    }

    private fun DrawnPlots.solved(answers: List<SharedLandAnswer>) = SolvedOverlaps(this, answers, current)

    private fun possible(
        kind: OverlapAnswerKind,
        place: Int,
        solved: SolvedOverlaps,
        plots: List<DraftShape>,
    ): Possible {
        val after =
            plots.mapNotNull { plot ->
                val shape = if (plot.place in solved.keptLand) solved.keptLand[plot.place] else plot.plotShape
                shape?.let { PlotAfterAnswer(plot.place.takeIf { it in places }, it) }
            }
        val answer =
            OverlapAnswer(
                kind = kind,
                place = place,
                appliesNow = kind == OverlapAnswerKind.KEEP && place == keeperNow,
                plots = after,
                gone = pair.places - after.mapNotNull { it.place }.toSet(),
            )
        return Possible(answer, after.map { all.plane.polygonOf(it.shape) })
    }
}

/** An [answer] with its plots on the plane, to compare them. */
private class Possible(
    val answer: OverlapAnswer,
    val land: List<Geometry>,
) {
    /** Whether both give plots with the same land, whatever their names (A155). */
    fun isSameLandAs(other: Possible) =
        land.size == other.land.size && land.all { plot -> other.land.any { plot.isSameLandAs(it) } }

    private fun Geometry.isSameLandAs(other: Geometry) =
        Overlay.OnGrid.without(this, other).area + Overlay.OnGrid.without(other, this).area <= DRAWING_ERROR
}

/** Without those that give the same land as one before them. */
private fun List<Possible>.withoutTheSameLand() = filterIndexed { i, answer -> take(i).none(answer::isSameLandAs) }
