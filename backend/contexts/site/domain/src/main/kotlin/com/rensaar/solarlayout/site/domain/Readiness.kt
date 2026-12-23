package com.rensaar.solarlayout.site.domain

/**
 * Whether a draft can be confirmed: the [blockers] that stop it, and the
 * [notices] that the user should know of, which never stop it. It can be
 * confirmed when it has no blocker.
 */
data class Readiness(
    val blockers: List<Problem>,
    val notices: List<Notice>,
) {
    /**
     * The places of the shapes that have the [blocker] and the [notice], or
     * either one when the other is null. No shape has no plot or is out of
     * date, and no shape is removed.
     */
    fun shapesWith(
        blocker: ProblemKind?,
        notice: NoticeKind?,
    ): Set<Int> {
        val blocked = blocker?.let { kind -> blockers.filter { it.kind == kind }.mapNotNull { it.place }.toSet() }
        val noticed = notice?.let { kind -> notices.filter { it.kind == kind }.mapNotNull { it.place }.toSet() }
        return listOfNotNull(blocked, noticed).reduceOrNull(Set<Int>::intersect).orEmpty()
    }
}

/**
 * 1 thing that the user should know before confirming, about the shape at
 * [place], or about a plot or obstacle that has no shape in the draft.
 */
data class Notice(
    val kind: NoticeKind,
    val place: Int? = null,
)

enum class NoticeKind {
    /** A shape outside each plot that nobody has marked, which is left out. */
    UNMARKED,

    /** A shape inside a plot that nobody has marked, which is left out (Q71). */
    INSIDE_PLOT,

    /** An unmarked piece of a plot that the new file splits. */
    SPLIT_PLOT,

    /** An unmarked area that is 1 piece of land with a matched plot, and that the import did not add (A117). */
    BESIDE_PLOT,

    /** A transmission line whose voltage is not known, or is above the highest in the default setbacks. */
    LINE_TO_CHECK,

    /** A plot joined from points that the user has not accepted, which is left out. */
    JOINED_PLOT,

    /** A plot or obstacle of the current revision that the confirmation removes (Q55). */
    REMOVED,
}

/**
 * The draft's readiness, when the site's current revision is
 * [currentRevision] and the draft [startedFrom] that revision, or from none.
 */
fun SiteImport.readiness(
    currentRevision: Int?,
    startedFrom: SiteRevision?,
    rules: SetbackRules,
): Readiness {
    val inside = shapesInside.flatMap { it.places }.toSet()
    val alone = allInside.flatMap { it.places }.toSet() - inside
    val notices =
        unmarked.filter { it.place !in alone }.map {
            Notice(if (it.place in inside) NoticeKind.INSIDE_PLOT else NoticeKind.UNMARKED, it.place)
        } +
            startedFrom?.let(::splitPlots).orEmpty().flatMap { split ->
                split.unmarked.map { Notice(NoticeKind.SPLIT_PLOT, it) }
            } +
            besidePlots.map { Notice(NoticeKind.BESIDE_PLOT, it) } +
            shapes.voltagesToCheck(rules).keys.map { Notice(NoticeKind.LINE_TO_CHECK, it) } +
            shapes
                .filter { it.joinedFrom.isNotEmpty() && it.mark == null }
                .map { Notice(NoticeKind.JOINED_PLOT, it.place) } +
            startedFrom?.let(::changesAgainst).orEmpty().filter { it.kind == ChangeKind.REMOVED }.map {
                Notice(NoticeKind.REMOVED)
            }
    return Readiness(blockers(currentRevision), notices)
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
 * [currentRevision]: in the file's order, then those about no shape.
 */
internal fun SiteImport.blockers(currentRevision: Int?): List<Problem> {
    val outOfDate = Problem(ProblemKind.OUT_OF_DATE).takeIf { startedFrom != currentRevision }
    return (boundaryProblems + shapes.flatMap { it.obstacleProblems() }).sortedBy { it.place ?: Int.MAX_VALUE } +
        listOfNotNull(outOfDate)
}
