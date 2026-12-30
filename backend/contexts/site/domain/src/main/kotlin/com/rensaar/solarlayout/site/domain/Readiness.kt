package com.rensaar.solarlayout.site.domain

/**
 * Whether a draft can be confirmed: the [blockers] that stop it, and the
 * [notices] that the user should know of, which never stop it. It can be
 * confirmed when it has no blocker.
 */
data class Readiness(
    val blockers: List<Problem>,
    val notices: List<Notice>,
)

/**
 * 1 thing that the user should know before confirming, about the shape at
 * [place], or about what has no shape in the draft: the site's plot setback, or
 * a plot or obstacle that is removed.
 */
data class Notice(
    val kind: NoticeKind,
    val place: Int? = null,
)

enum class NoticeKind {
    /** A shape of the file that nobody has marked, which is left out, also 1 inside a plot (Q102, A123). */
    UNMARKED,

    /** An unmarked piece of a plot that the new file splits. */
    SPLIT_PLOT,

    /** An unmarked area that is 1 piece of land with a matched plot, and that the import did not add (A117). */
    BESIDE_PLOT,

    /** A transmission line whose voltage is not known, or is above the highest in the default setbacks. */
    LINE_TO_CHECK,

    /**
     * A setback that the user gave, which is larger than any default. The plot
     * setback of the site has no place (A167).
     */
    SETBACK_TO_CHECK,

    /** A plot joined from points that the user has not accepted, which is left out. */
    JOINED_PLOT,

    /** A plot or obstacle of the current revision that the confirmation removes (Q55). */
    REMOVED,
}

/**
 * The draft's readiness, when the site's current revision is
 * [currentRevision] and the draft [startedFrom] that revision, or from none.
 * The [limit] says how much land the plots may have.
 */
fun ReviewedImport.readiness(
    currentRevision: Int?,
    startedFrom: SiteRevision?,
    rules: SetbackRules,
    limit: AreaLimit,
): Readiness = Readiness(blockers(currentRevision, limit), import.notices(startedFrom, rules))

private fun SiteImport.notices(
    startedFrom: SiteRevision?,
    rules: SetbackRules,
): List<Notice> =
    shapesToReview.map { Notice(NoticeKind.UNMARKED, it.place) } +
        startedFrom?.let(::splitPlots).orEmpty().flatMap { split ->
            split.unmarked.map { Notice(NoticeKind.SPLIT_PLOT, it) }
        } +
        besidePlots.map { Notice(NoticeKind.BESIDE_PLOT, it) } +
        shapes.voltagesToCheck(rules).keys.map { Notice(NoticeKind.LINE_TO_CHECK, it) } +
        listOfNotNull(Notice(NoticeKind.SETBACK_TO_CHECK).takeIf { isPlotSetbackToCheck(startedFrom, rules) }) +
        setbacksToCheck(startedFrom, rules).map { Notice(NoticeKind.SETBACK_TO_CHECK, it) } +
        shapes
            .filter { it.joinedFrom.isNotEmpty() && it.mark == null }
            .map { Notice(NoticeKind.JOINED_PLOT, it.place) } +
        startedFrom?.let(::changesAgainst).orEmpty().filter { it.kind == ChangeKind.REMOVED }.map {
            Notice(NoticeKind.REMOVED)
        }

/** The file's shapes that nobody has marked. The parts of a joined shape are shown as that shape (Q102, A123). */
private val SiteImport.shapesToReview: List<DraftShape>
    get() {
        val joined = shapes.flatMap { it.joinedFrom }.toSet()
        return unmarked.filter { it.place !in joined }
    }

/** The places of the unmarked areas in each joined outline of which another part is a matched plot. */
private val SiteImport.besidePlots: List<Int>
    get() {
        val plots = shapes.filter { it.landId is PlotId }.places
        val areas = unmarked.filter { it.isDrawnAsArea }.places
        return suggestedOutlines
            .filter { outline -> outline.isJoined && outline.places.any { it in plots } }
            .flatMap { outline -> outline.places.filter { it in areas } }
    }

/**
 * Every reason that stops the confirmation, when the site's current revision is
 * [currentRevision] and the plots may have this much land: in the file's
 * order, then those about no shape.
 */
internal fun ReviewedImport.blockers(
    currentRevision: Int?,
    limit: AreaLimit,
): List<Problem> {
    val outOfDate = Problem(ProblemKind.OUT_OF_DATE).takeIf { import.startedFrom != currentRevision }
    val tooMuchLand = limit.excessOf(import)?.let { Problem(ProblemKind.TOO_MUCH_LAND, tooMuchLand = it) }
    return (boundaryProblems + import.shapes.flatMap { it.obstacleProblems() }).sortedBy { it.place ?: Int.MAX_VALUE } +
        listOfNotNull(outOfDate, tooMuchLand)
}
