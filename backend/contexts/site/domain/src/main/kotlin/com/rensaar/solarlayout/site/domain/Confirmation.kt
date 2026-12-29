package com.rensaar.solarlayout.site.domain

/** What a shape matched with this is marked as. */
internal val LandId.mark get() = if (this is PlotId) Mark.PLOT else Mark.OBSTACLE

/** The plot or obstacle that this shape replaces when the draft is confirmed; null for new land. */
internal val DraftShape.landId: LandId?
    get() = match?.id?.takeIf { it.mark == mark }

internal fun SiteRevision.nameOf(id: LandId) =
    when (id) {
        is PlotId -> plot(id).name
        is ObstacleId -> obstacle(id).name
    }

internal fun SiteRevision.ownSetbackOf(id: LandId) =
    when (id) {
        is PlotId -> plot(id).ownSetback
        is ObstacleId -> obstacle(id).ownSetback
    }

/** The facts of the obstacle; null while its type is missing. */
internal val DraftShape.facts: ObstacleFacts?
    get() = type?.let { ObstacleFacts(it, height, width, canopyWidth) }

/** Why this shape stops a confirmation as an obstacle. */
internal fun DraftShape.obstacleProblems(): List<Problem> =
    if (mark == Mark.OBSTACLE) {
        listOfNotNull(
            ProblemKind.OPEN_DEFECT.takeIf { hasOpenDefect },
            ProblemKind.NO_TYPE.takeIf { type == null },
        ).map { Problem(it, place) }
    } else {
        emptyList()
    }

internal fun DraftShape.toPlot(): ConfirmedPlot? =
    if (mark == Mark.PLOT) {
        ConfirmedPlot(landId as? PlotId, checkNotNull(name), checkNotNull(plotShape), ownSetback)
    } else {
        null
    }

internal fun DraftShape.toObstacle(): ConfirmedObstacle? =
    if (mark == Mark.OBSTACLE) {
        ConfirmedObstacle(landId as? ObstacleId, checkNotNull(name), shape, checkNotNull(facts), origin, ownSetback)
    } else {
        null
    }
