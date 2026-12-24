package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.Voltage
import com.rensaar.solarlayout.site.adapter.web.api.DraftShapeClosingLength
import com.rensaar.solarlayout.site.adapter.web.api.DraftShapeMeasuredArea
import com.rensaar.solarlayout.site.adapter.web.api.DraftShapeMeasuredLength
import com.rensaar.solarlayout.site.adapter.web.api.DraftShapeMeasuredPerimeter
import com.rensaar.solarlayout.site.adapter.web.api.ObstacleDescriptionCanopyWidth
import com.rensaar.solarlayout.site.adapter.web.api.ObstacleDescriptionHeight
import com.rensaar.solarlayout.site.adapter.web.api.ObstacleDescriptionLineVoltage
import com.rensaar.solarlayout.site.adapter.web.api.ObstacleDescriptionWidth
import com.rensaar.solarlayout.site.adapter.web.api.ShapeKind
import com.rensaar.solarlayout.site.application.ShapeFacts
import com.rensaar.solarlayout.site.domain.AreaShape
import com.rensaar.solarlayout.site.domain.Defect
import com.rensaar.solarlayout.site.domain.DraftShape
import com.rensaar.solarlayout.site.domain.LineShape
import com.rensaar.solarlayout.site.domain.Mark
import com.rensaar.solarlayout.site.domain.ObstacleType
import com.rensaar.solarlayout.site.domain.PointShape
import com.rensaar.solarlayout.site.domain.VoltageToCheck
import com.rensaar.solarlayout.site.domain.WayToDraw
import com.rensaar.solarlayout.site.adapter.web.api.DraftShape as ApiDraftShape
import com.rensaar.solarlayout.site.adapter.web.api.FactsTaken as ApiFactsTaken
import com.rensaar.solarlayout.site.adapter.web.api.LineCurrent as ApiLineCurrent
import com.rensaar.solarlayout.site.adapter.web.api.Mark as ApiMark
import com.rensaar.solarlayout.site.adapter.web.api.MarkOff as ApiMarkOff
import com.rensaar.solarlayout.site.adapter.web.api.MarkOffCause as ApiMarkOffCause
import com.rensaar.solarlayout.site.adapter.web.api.NoticeKind as ApiNoticeKind
import com.rensaar.solarlayout.site.adapter.web.api.ObstacleDescription as ApiObstacleDescription
import com.rensaar.solarlayout.site.adapter.web.api.ObstacleFact as ApiObstacleFact
import com.rensaar.solarlayout.site.adapter.web.api.ObstacleType as ApiObstacleType
import com.rensaar.solarlayout.site.adapter.web.api.Origin as ApiOrigin
import com.rensaar.solarlayout.site.adapter.web.api.ProblemKind as ApiProblemKind
import com.rensaar.solarlayout.site.adapter.web.api.VoltageToCheck as ApiVoltageToCheck
import com.rensaar.solarlayout.site.adapter.web.api.WayToDraw as ApiWayToDraw

// The contract's shapes of a draft's points, lines and areas, with their
// facts (contracts/site.yaml).

/**
 * The shape with the [facts] that the import finds about it:
 * the marks it can take and those it cannot, whether it can be joined, why
 * its voltage is to check, where an obstacle came from, its blockers and notices, and the overlap or the
 * distance of its match when that is known, with what "No" does while it waits
 * for an answer.
 */
internal fun DraftShape.toResponse(facts: ShapeFacts) =
    ApiDraftShape(
        place = place,
        folder = folder,
        kind = kind(),
        joinedFrom = joinedFrom,
        closingLength = facts.closingLengths[place]?.toClosingLength(),
        defects = defects.map(Defect::toResponse),
        marks = marks.map { it.toResponse() },
        marksOff = marksOff.map { ApiMarkOff(it.mark.toResponse(), ApiMarkOffCause.valueOf(it.cause.name)) },
        joinable = place in facts.joinable,
        origin = facts.origins[place]?.let { ApiOrigin.valueOf(it.name) },
        redrawable = place in facts.redrawable,
        removable = true.takeIf { place in facts.removable },
        factsTaken =
            factsTaken.map { (kind, taken) ->
                ApiFactsTaken(ApiObstacleType.valueOf(kind.name), taken.map { ApiObstacleFact.valueOf(it.name) })
            },
        blockers = facts.blockers[place].orEmpty().map { ApiProblemKind.valueOf(it.name) },
        notices = facts.notices[place].orEmpty().map { ApiNoticeKind.valueOf(it.name) },
        voltageToCheck = facts.voltagesToCheck[place]?.toResponse(),
        name = name,
        nameInFile = nameInFile?.takeIf { match != null },
        mark = mark?.toResponse(),
        areaInFile = areaInFile,
        measuredArea = measuredArea?.let { DraftShapeMeasuredArea(it.squareMetres, DraftShapeMeasuredArea.Unit.M2) },
        measuredPerimeter =
            measuredPerimeter?.let { DraftShapeMeasuredPerimeter(it.metres, DraftShapeMeasuredPerimeter.Unit.M) },
        measuredLength = measuredLength?.let { DraftShapeMeasuredLength(it.metres, DraftShapeMeasuredLength.Unit.M) },
        obstacle = if (place in facts.origins) obstacleFacts() else null,
        match = match?.toResponse(facts.overlaps[place], facts.distances[place]),
    )

private fun Length.toClosingLength() = DraftShapeClosingLength(metres, DraftShapeClosingLength.Unit.M)

private fun DraftShape.obstacleFacts() =
    ApiObstacleDescription(
        type = type?.toResponse(),
        lineVoltage = type?.lineVoltage?.toResponse(),
        lineCurrent = type?.lineCurrent?.let { ApiLineCurrent.valueOf(it.name) },
        height = height?.let { ObstacleDescriptionHeight(it.metres, ObstacleDescriptionHeight.Unit.M) },
        width = width?.let { ObstacleDescriptionWidth(it.metres, ObstacleDescriptionWidth.Unit.M) },
        canopyWidth =
            canopyWidth?.let { ObstacleDescriptionCanopyWidth(it.metres, ObstacleDescriptionCanopyWidth.Unit.M) },
    )

internal fun Voltage.toResponse() = ObstacleDescriptionLineVoltage(volts, ObstacleDescriptionLineVoltage.Unit.V)

internal fun ObstacleType.toResponse() = ApiObstacleType.valueOf(kind.name)

internal fun VoltageToCheck.toResponse() = ApiVoltageToCheck.valueOf(name)

internal fun Mark.toResponse() = ApiMark.valueOf(name)

private fun DraftShape.kind() =
    when (drawn) {
        is PointShape -> ShapeKind.POINT
        is LineShape -> ShapeKind.LINE
        is AreaShape -> ShapeKind.AREA
    }

/** What a new obstacle drawn this way starts with. Its type is the 1 that it is listed under. */
internal fun WayToDraw.toResponse() =
    ApiWayToDraw(
        ShapeKind.valueOf(form.name),
        ApiObstacleDescription(
            lineCurrent = starts.type?.lineCurrent?.let { ApiLineCurrent.valueOf(it.name) },
            height = starts.height?.let { ObstacleDescriptionHeight(it.metres, ObstacleDescriptionHeight.Unit.M) },
            canopyWidth =
                starts.canopyWidth?.let {
                    ObstacleDescriptionCanopyWidth(it.metres, ObstacleDescriptionCanopyWidth.Unit.M)
                },
        ),
    )
