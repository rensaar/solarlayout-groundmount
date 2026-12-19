package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.Voltage
import com.rensaar.solarlayout.site.adapter.web.api.DraftFeature
import com.rensaar.solarlayout.site.adapter.web.api.DraftMap
import com.rensaar.solarlayout.site.adapter.web.api.DraftProperties
import com.rensaar.solarlayout.site.adapter.web.api.DraftShapeClosingLength
import com.rensaar.solarlayout.site.adapter.web.api.DraftShapeMeasuredArea
import com.rensaar.solarlayout.site.adapter.web.api.DraftShapeMeasuredLength
import com.rensaar.solarlayout.site.adapter.web.api.DraftShapeMeasuredPerimeter
import com.rensaar.solarlayout.site.adapter.web.api.ObstacleDescriptionHeight
import com.rensaar.solarlayout.site.adapter.web.api.ObstacleDescriptionLineVoltage
import com.rensaar.solarlayout.site.adapter.web.api.ObstacleDescriptionWidth
import com.rensaar.solarlayout.site.adapter.web.api.Part
import com.rensaar.solarlayout.site.adapter.web.api.ShapeKind
import com.rensaar.solarlayout.site.application.ListDraftShapes
import com.rensaar.solarlayout.site.domain.AreaShape
import com.rensaar.solarlayout.site.domain.Defect
import com.rensaar.solarlayout.site.domain.DraftShape
import com.rensaar.solarlayout.site.domain.LineShape
import com.rensaar.solarlayout.site.domain.Mark
import com.rensaar.solarlayout.site.domain.ObstacleType
import com.rensaar.solarlayout.site.domain.PointShape
import com.rensaar.solarlayout.site.domain.SiteImport
import com.rensaar.solarlayout.site.domain.VoltageToCheck
import com.rensaar.solarlayout.site.domain.closingLengths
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
import com.rensaar.solarlayout.site.adapter.web.api.ProblemKind as ApiProblemKind
import com.rensaar.solarlayout.site.adapter.web.api.VoltageToCheck as ApiVoltageToCheck

// The contract's shapes of a draft's points, lines and areas, in a list and
// on a map (contracts/site.yaml).

/**
 * The shape on the page that is [listed], with what the list found about it:
 * the marks it can take and those it cannot, whether it can be joined, why
 * its voltage is to check, its blockers and notices, and the overlap or the
 * distance of its match when that is known.
 */
internal fun DraftShape.toResponse(listed: ListDraftShapes.Result) =
    ApiDraftShape(
        place = place,
        folder = folder,
        kind = kind(),
        joinedFrom = joinedFrom,
        closingLength = listed.closingLengths[place]?.toClosingLength(),
        defects = defects.map(Defect::toResponse),
        marks = marks.map { it.toResponse() },
        marksOff = marksOff.map { ApiMarkOff(it.mark.toResponse(), ApiMarkOffCause.valueOf(it.cause.name)) },
        joinable = place in listed.joinable,
        factsTaken =
            factsTaken.map { (kind, facts) ->
                ApiFactsTaken(ApiObstacleType.valueOf(kind.name), facts.map { ApiObstacleFact.valueOf(it.name) })
            },
        blockers = listed.blockers[place].orEmpty().map { ApiProblemKind.valueOf(it.name) },
        notices = listed.notices[place].orEmpty().map { ApiNoticeKind.valueOf(it.name) },
        voltageToCheck = listed.voltagesToCheck[place]?.toResponse(),
        name = name,
        mark = mark?.toResponse(),
        areaInFile = areaInFile,
        measuredArea = measuredArea?.let { DraftShapeMeasuredArea(it.squareMetres, DraftShapeMeasuredArea.Unit.M2) },
        measuredPerimeter =
            measuredPerimeter?.let { DraftShapeMeasuredPerimeter(it.metres, DraftShapeMeasuredPerimeter.Unit.M) },
        measuredLength = measuredLength?.let { DraftShapeMeasuredLength(it.metres, DraftShapeMeasuredLength.Unit.M) },
        obstacle = if (mark == Mark.OBSTACLE) facts() else null,
        match = match?.toResponse(listed.overlaps[place], listed.distances[place]),
    )

private fun Length.toClosingLength() = DraftShapeClosingLength(metres, DraftShapeClosingLength.Unit.M)

private fun DraftShape.facts() =
    ApiObstacleDescription(
        type = type?.toResponse(),
        lineVoltage = type?.lineVoltage?.toResponse(),
        lineCurrent = type?.lineCurrent?.let { ApiLineCurrent.valueOf(it.name) },
        height = height?.let { ObstacleDescriptionHeight(it.metres, ObstacleDescriptionHeight.Unit.M) },
        width = width?.let { ObstacleDescriptionWidth(it.metres, ObstacleDescriptionWidth.Unit.M) },
    )

internal fun Voltage.toResponse() = ObstacleDescriptionLineVoltage(volts, ObstacleDescriptionLineVoltage.Unit.V)

internal fun ObstacleType.toResponse() = ApiObstacleType.valueOf(kind.name)

internal fun VoltageToCheck.toResponse() = ApiVoltageToCheck.valueOf(name)

internal fun Mark.toResponse() = ApiMark.valueOf(name)

private fun DraftShape.kind() =
    when (uploaded) {
        is PointShape -> ShapeKind.POINT
        is LineShape -> ShapeKind.LINE
        is AreaShape -> ShapeKind.AREA
    }

/**
 * The [shapes] of the import, as GeoJSON, with the import's version, and by
 * place the [overlaps] and [distances] of their matches.
 */
internal fun SiteImport.toMap(
    shapes: List<DraftShape>,
    overlaps: Map<Int, Double>,
    distances: Map<Int, Length>,
): DraftMap {
    val closingLengths = closingLengths()
    val features = shapes.map { it.toFeature(overlaps[it.place], distances[it.place], closingLengths[it.place]) }
    return DraftMap(DraftMap.Type.FEATURE_COLLECTION, version, features)
}

private fun DraftShape.toFeature(
    overlap: Double?,
    distance: Length?,
    closingLength: Length?,
) = DraftFeature(
    DraftFeature.Type.FEATURE,
    place,
    uploaded.toGeometry(),
    DraftProperties(
        place = place,
        folder = folder,
        kind = kind(),
        defects = defects.map(Defect::toResponse),
        name = name,
        mark = mark?.toResponse(),
        obstacleType = type?.toResponse(),
        match = match?.toResponse(overlap, distance),
        closingLength = closingLength?.toClosingLength(),
        repaired = repaired?.toGeometry(),
        parts = parts.map { Part(it.shape.toGeometry(), it.area.toDefectArea()) }.ifEmpty { null },
    ),
)
