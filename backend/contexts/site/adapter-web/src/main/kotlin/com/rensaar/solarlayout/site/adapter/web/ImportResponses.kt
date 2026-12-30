package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.site.adapter.web.api.DefectGap
import com.rensaar.solarlayout.site.adapter.web.api.DefectGapLimit
import com.rensaar.solarlayout.site.adapter.web.api.DefectLoop
import com.rensaar.solarlayout.site.adapter.web.api.DefectLoopLimit
import com.rensaar.solarlayout.site.adapter.web.api.JoinedPlots
import com.rensaar.solarlayout.site.adapter.web.api.LandFileType
import com.rensaar.solarlayout.site.adapter.web.api.OverlapArea
import com.rensaar.solarlayout.site.adapter.web.api.SiteImportAreaOfPlots
import com.rensaar.solarlayout.site.adapter.web.api.SourceAccuracy
import com.rensaar.solarlayout.site.application.ImportReview
import com.rensaar.solarlayout.site.application.SiteImportOverview
import com.rensaar.solarlayout.site.domain.Area
import com.rensaar.solarlayout.site.domain.Defect
import com.rensaar.solarlayout.site.domain.OriginalFile
import com.rensaar.solarlayout.site.domain.Overlap
import com.rensaar.solarlayout.site.domain.SiteImport
import com.rensaar.solarlayout.site.domain.Source
import com.rensaar.solarlayout.site.domain.canRedo
import com.rensaar.solarlayout.site.domain.canUndo
import com.rensaar.solarlayout.site.domain.changedByUser
import com.rensaar.solarlayout.site.domain.endsWhenLeft
import com.rensaar.solarlayout.site.domain.joinedPlots
import org.springframework.core.convert.converter.Converter
import org.springframework.stereotype.Component
import java.time.Instant
import java.time.OffsetDateTime
import java.time.ZoneOffset
import com.rensaar.solarlayout.site.adapter.web.api.Defect as ApiDefect
import com.rensaar.solarlayout.site.adapter.web.api.DefectKind as ApiDefectKind
import com.rensaar.solarlayout.site.adapter.web.api.DefectState as ApiDefectState
import com.rensaar.solarlayout.site.adapter.web.api.ImportState as ApiImportState
import com.rensaar.solarlayout.site.adapter.web.api.NotShown as ApiNotShown
import com.rensaar.solarlayout.site.adapter.web.api.NotShownKind as ApiNotShownKind
import com.rensaar.solarlayout.site.adapter.web.api.OriginalFile as ApiOriginalFile
import com.rensaar.solarlayout.site.adapter.web.api.OtherReason as ApiOtherReason
import com.rensaar.solarlayout.site.adapter.web.api.Overlap as ApiOverlap
import com.rensaar.solarlayout.site.adapter.web.api.OverlapState as ApiOverlapState
import com.rensaar.solarlayout.site.adapter.web.api.SiteImport as ApiSiteImport
import com.rensaar.solarlayout.site.adapter.web.api.SiteImportOverview as ApiSiteImportOverview
import com.rensaar.solarlayout.site.adapter.web.api.Source as ApiSource

// The contract's shapes of an import and its source (contracts/site.yaml).
// The storage key of a file stays inside: the API shows its name, size and
// checksum. The names of the enum values are the same on both sides.

internal fun Instant.utc(): OffsetDateTime = atOffset(ZoneOffset.UTC)

private fun OriginalFile.toResponse() = ApiOriginalFile(name, sizeInBytes, checksum, LandFileType.forValue(type))

internal fun Source.toResponse() =
    ApiSource(
        date = date.utc(),
        addedBy = addedBy.toString(),
        file = file?.toResponse(),
        editedFrom = editedFrom,
        coordinateSystem = coordinateSystem,
        accuracy = accuracy?.let { SourceAccuracy(it.metres, SourceAccuracy.Unit.M) },
        surveyDate = surveyDate,
    )

/** Reads the `state` query parameter in the contract's form, such as `draft`. */
@Component
class ImportStateConverter : Converter<String, ApiImportState> {
    override fun convert(source: String): ApiImportState = ApiImportState.forValue(source)
}

internal fun SiteImportOverview.toResponse() =
    ApiSiteImportOverview(
        id = id.toString(),
        state = ApiImportState.valueOf(state.name),
        source = source.toResponse(),
        version = version,
        createdAt = createdAt.utc(),
        updatedAt = updatedAt.utc(),
        startedFrom = startedFrom,
    )

internal fun ImportReview.toResponse() =
    ApiSiteImport(
        id = import.id.toString(),
        projectId = import.projectId.toString(),
        state = ApiImportState.valueOf(import.state.name),
        source = import.source.toResponse(),
        notShown = import.notShown.map { ApiNotShown(ApiNotShownKind.valueOf(it.kind.name), it.name) },
        overlaps = overlaps.map { it.toResponse() },
        joinedPlots = import.joinedPlots.map { JoinedPlots(it.place, it.from) },
        droppedObstacles = droppedObstacles,
        suggestedOutlines = import.suggestedOutlines.size,
        linesToCheck = linesToCheck.sorted(),
        fewestPointsToJoin = SiteImport.FEWEST_POINTS_TO_JOIN,
        canUndo = import.canUndo,
        canRedo = import.canRedo,
        endsWhenLeft = import.endsWhenLeft,
        changedByUser = import.changedByUser,
        readiness = readiness.toResponse(),
        version = import.version,
        createdAt = import.createdAt.utc(),
        updatedAt = import.updatedAt.utc(),
        siteId = import.siteId?.toString(),
        startedFrom = import.startedFrom,
        differentLand = import.differentLand,
        changes = changes?.counts(changedPlotSetback),
        areaOfPlots = areaOfPlots?.let { SiteImportAreaOfPlots(it.squareMetres, SiteImportAreaOfPlots.Unit.M2) },
        plotSetback = plotSetback.toResponse(),
        plotSetbackToCheck = plotSetbackToCheck,
        progress = progress?.toResponse(),
        changed = changedFacts?.toResponse(),
    )

private fun Overlap.toResponse() =
    ApiOverlap(
        places = places,
        state = ApiOverlapState.valueOf(state.name),
        area = OverlapArea(area.squareMetres, OverlapArea.Unit.M2),
        land = land.map { it.toGeometry() },
        canKeep = canKeep,
        keptBy = keptBy,
    )

internal fun Defect.toResponse() =
    ApiDefect(
        kind = ApiDefectKind.valueOf(kind.name),
        state = ApiDefectState.valueOf(state.name),
        gap = gap?.let { DefectGap(it.metres, DefectGap.Unit.M) },
        loop = loop?.toDefectArea(),
        outside = outside?.toDefectArea(),
        gapLimit = gapLimit?.let { DefectGapLimit(it.metres, DefectGapLimit.Unit.M) },
        loopLimit = loopLimit?.let { DefectLoopLimit(it.squareMetres, DefectLoopLimit.Unit.M2) },
        reason = reason?.let { ApiOtherReason.valueOf(it.name) },
        location = location?.toGeometry(),
    )

internal fun Area.toDefectArea() = DefectLoop(squareMetres, DefectLoop.Unit.M2)
