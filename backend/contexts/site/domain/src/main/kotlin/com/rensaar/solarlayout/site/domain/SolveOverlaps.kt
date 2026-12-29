package com.rensaar.solarlayout.site.domain

import java.time.Instant

// What the user does with 2 plots that overlap (Q112, Q115). Each is 1 change
// of the draft, also in 1 that started from the current revision (A142).

/** The overlaps of the draft's plots, with the land that each plot keeps. Null when no 2 plots can overlap. */
internal fun SiteImport.solvedOverlaps(current: SiteRevision?): SolvedOverlaps? {
    val plots = shapes.filter { it.mark == Mark.PLOT && it.plotShape != null }
    return if (plots.size < 2) null else SolvedOverlaps(plots, sharedLandAnswers, current)
}

/**
 * The user says that the plot at place [keeper] keeps the land that it shares
 * with the [other]. It takes the place of an earlier answer for the 2, or of
 * what the import fixed (A145).
 */
fun SiteImport.keepSharedLand(
    keeper: Int,
    other: Int,
    current: SiteRevision?,
    at: Instant,
): SiteImport =
    change(at, UserAction.KEEP_SHARED_LAND) {
        val answer = SharedLandAnswer(keeper, other)
        val overlap = overlapsOf(answer.places, current)
        if (overlap.all { it.state == OverlapState.ANSWERED && it.keptBy == keeper }) return@change this
        val answered =
            copy(
                sharedLandAnswers =
                    sharedLandAnswers.with(
                        answer,
                        overlap.any {
                            it.state ==
                                OverlapState.ANSWERED
                        },
                    ),
            )
        val isKept =
            answered
                .solvedOverlaps(current)
                ?.overlaps
                .orEmpty()
                .any { it.isAnswered(answer) }
        refuseUnless(isKept, Refusal.CANNOT_KEEP_SHARED_LAND)
        answered
    }

/**
 * The answers with this new one. It takes the place of an earlier one that
 * [counts], so that the answers after it still hold. Otherwise it comes last.
 */
private fun List<SharedLandAnswer>.with(
    answer: SharedLandAnswer,
    counts: Boolean,
) = if (counts) {
    map { if (it.places == answer.places) answer else it }
} else {
    filter { it.places != answer.places } + answer
}

private fun Overlap.isAnswered(answer: SharedLandAnswer) =
    state == OverlapState.ANSWERED && places.toSet() == answer.places && keptBy == answer.keeper

/** Refuses plots that do not overlap. */
internal fun SiteImport.overlapsOf(
    places: Set<Int>,
    current: SiteRevision?,
): List<Overlap> {
    val found = solvedOverlaps(current)?.overlaps.orEmpty().filter { it.places.toSet() == places }
    refuseUnless(found.isNotEmpty(), Refusal.PLOTS_DO_NOT_OVERLAP)
    return found
}
