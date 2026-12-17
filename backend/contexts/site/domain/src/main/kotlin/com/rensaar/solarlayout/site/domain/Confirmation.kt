package com.rensaar.solarlayout.site.domain

/** What a shape matched with this is marked as. */
internal val LandId.use get() = if (this is PlotId) Use.PLOT else Use.OBSTACLE

/** The plot or obstacle that this shape replaces when the draft is confirmed; null for new land. */
internal val DraftShape.landId: LandId?
    get() = match?.takeIf { it.state != MatchState.PROPOSED && it.id.use == use }?.id

/**
 * True while the user has not said whether a proposed match is right.
 * Leaving the shape out is an answer too.
 */
internal val DraftShape.awaitsAnswer: Boolean
    get() = match?.state == MatchState.PROPOSED && (use == null || use == match.id.use)

internal fun SiteRevision.nameOf(id: LandId) =
    when (id) {
        is PlotId -> plot(id).name
        is ObstacleId -> obstacle(id).name
    }

/** True when this shape has the name and the facts of the plot or obstacle with this [id]. */
internal fun DraftShape.hasFactsOf(
    id: LandId,
    current: SiteRevision,
) = name == current.nameOf(id) && (id !is ObstacleId || current.obstacle(id).facts == facts)

/** The facts of the obstacle; null while its type or its height is missing. */
private val DraftShape.facts: ObstacleFacts?
    get() = if (type == null || height == null) null else ObstacleFacts(type, height, width)

/** Why this shape stops a confirmation. */
internal fun DraftShape.problems(): List<Problem> =
    listOfNotNull(
        ProblemKind.OPEN_DEFECT.takeIf { isUsed && hasOpenDefect },
        ProblemKind.UNANSWERED_MATCH.takeIf { awaitsAnswer },
        ProblemKind.NO_TYPE.takeIf { use == Use.OBSTACLE && type == null },
        ProblemKind.NO_HEIGHT.takeIf { use == Use.OBSTACLE && height == null },
    ).map { Problem(it, place) }

internal fun DraftShape.toPlot(): ConfirmedPlot? =
    if (use == Use.PLOT) ConfirmedPlot(landId as? PlotId, checkNotNull(name), checkNotNull(plotShape)) else null

internal fun DraftShape.toObstacle(): ConfirmedObstacle? =
    if (use == Use.OBSTACLE) {
        ConfirmedObstacle(landId as? ObstacleId, checkNotNull(name), shape, checkNotNull(facts))
    } else {
        null
    }
