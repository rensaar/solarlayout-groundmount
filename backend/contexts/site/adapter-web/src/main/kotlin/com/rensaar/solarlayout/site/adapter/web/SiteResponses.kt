package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.application.PresignedDownload
import com.rensaar.solarlayout.application.PresignedUpload
import com.rensaar.solarlayout.site.adapter.web.api.BuildableAreaPreview
import com.rensaar.solarlayout.site.adapter.web.api.BuildableAreaPreviewArea
import com.rensaar.solarlayout.site.adapter.web.api.Download
import com.rensaar.solarlayout.site.adapter.web.api.DraftBuildableAreaPreview
import com.rensaar.solarlayout.site.adapter.web.api.ObstacleArea
import com.rensaar.solarlayout.site.adapter.web.api.ObstacleCanopyWidth
import com.rensaar.solarlayout.site.adapter.web.api.ObstacleHeight
import com.rensaar.solarlayout.site.adapter.web.api.ObstacleLength
import com.rensaar.solarlayout.site.adapter.web.api.ObstacleWidth
import com.rensaar.solarlayout.site.adapter.web.api.PlotArea
import com.rensaar.solarlayout.site.adapter.web.api.PlotPerimeter
import com.rensaar.solarlayout.site.adapter.web.api.SiteRevisionSumOfPlotAreas
import com.rensaar.solarlayout.site.adapter.web.api.SiteRevisionSummaryArea
import com.rensaar.solarlayout.site.adapter.web.api.SiteRevisionSummaryPerimeter
import com.rensaar.solarlayout.site.adapter.web.api.Upload
import com.rensaar.solarlayout.site.application.GetBuildableAreaPreview
import com.rensaar.solarlayout.site.application.GetDraftBuildableAreaPreview
import com.rensaar.solarlayout.site.application.GetSiteRevision
import com.rensaar.solarlayout.site.application.SiteOverview
import com.rensaar.solarlayout.site.application.SiteRevisionSummary
import com.rensaar.solarlayout.site.domain.Obstacle
import com.rensaar.solarlayout.site.domain.Plot
import com.rensaar.solarlayout.site.domain.SetbackRules
import com.rensaar.solarlayout.site.domain.SiteRevision
import com.rensaar.solarlayout.site.domain.plotSetback
import com.rensaar.solarlayout.site.domain.setbackOf
import com.rensaar.solarlayout.site.adapter.web.api.LineCurrent as ApiLineCurrent
import com.rensaar.solarlayout.site.adapter.web.api.Obstacle as ApiObstacle
import com.rensaar.solarlayout.site.adapter.web.api.Plot as ApiPlot
import com.rensaar.solarlayout.site.adapter.web.api.Site as ApiSite
import com.rensaar.solarlayout.site.adapter.web.api.SiteRevision as ApiSiteRevision
import com.rensaar.solarlayout.site.adapter.web.api.SiteRevisionSummary as ApiSiteRevisionSummary

// The contract's shapes of a site and its revisions, and of the links to
// storage (contracts/site.yaml).

internal fun PresignedUpload.toResponse() = Upload(key.value, url, headers, expiresAt.utc())

internal fun PresignedDownload.toResponse() = Download(url, fileName, expiresAt.utc())

internal fun SiteOverview.toResponse() =
    ApiSite(
        id = site.id.toString(),
        projectId = site.projectId.toString(),
        currentRevision = current.toResponse(),
        version = site.version,
        createdAt = site.createdAt.utc(),
        updatedAt = site.updatedAt.utc(),
    )

internal fun SiteRevisionSummary.toResponse() =
    ApiSiteRevisionSummary(
        number = number,
        createdAt = createdAt.utc(),
        area = SiteRevisionSummaryArea(area.squareMetres, SiteRevisionSummaryArea.Unit.M2),
        perimeter = SiteRevisionSummaryPerimeter(perimeter.metres, SiteRevisionSummaryPerimeter.Unit.M),
        centroid = centroid.toGeometry(),
        timeZone = timeZone.id,
        source = source.toResponse(),
    )

internal fun GetSiteRevision.Result.toResponse(): ApiSiteRevision {
    val summary = SiteRevisionSummary.of(revision).toResponse()
    return ApiSiteRevision(
        siteId = revision.siteId.toString(),
        number = summary.number,
        createdAt = summary.createdAt,
        area = summary.area,
        sumOfPlotAreas =
            SiteRevisionSumOfPlotAreas(revision.sumOfPlotAreas.squareMetres, SiteRevisionSumOfPlotAreas.Unit.M2),
        plotsShareLand = revision.plotsShareLand,
        plotSetback = revision.plotSetback(setbacks).toResponse(),
        perimeter = summary.perimeter,
        centroid = summary.centroid,
        timeZone = summary.timeZone,
        source = summary.source,
        plots = revision.plots.map { it.toResponse(revision, setbacks) },
        obstacles = revision.obstacles.map { it.toResponse(this) },
    )
}

internal fun GetBuildableAreaPreview.Result.toResponse(query: GetBuildableAreaPreview.Query) =
    BuildableAreaPreview(
        siteId = query.siteId.toString(),
        number = query.number,
        area = BuildableAreaPreviewArea(preview.area.squareMetres, BuildableAreaPreviewArea.Unit.M2),
        shapes = preview.shapes.map { it.toGeometry() },
        linesToCheck = linesToCheck.map { it.toString() },
    )

internal fun GetDraftBuildableAreaPreview.Result.toResponse() =
    DraftBuildableAreaPreview(
        version = version,
        area = BuildableAreaPreviewArea(preview.area.squareMetres, BuildableAreaPreviewArea.Unit.M2),
        shapes = preview.shapes.map { it.toGeometry() },
    )

private fun Plot.toResponse(
    revision: SiteRevision,
    setbacks: SetbackRules,
) = ApiPlot(
    id = id.toString(),
    name = name,
    area = PlotArea(area.squareMetres, PlotArea.Unit.M2),
    perimeter = PlotPerimeter(perimeter.metres, PlotPerimeter.Unit.M),
    setback = revision.setbackOf(this, setbacks).toResponse(),
    geometry = shape.toGeometry(),
)

private fun Obstacle.toResponse(read: GetSiteRevision.Result) =
    ApiObstacle(
        id = id.toString(),
        name = name,
        type = facts.type.toResponse(),
        height = facts.height?.let { ObstacleHeight(it.metres, ObstacleHeight.Unit.M) },
        heightGiven = facts.isHeightGiven,
        voltageToCheck = read.voltagesToCheck[id]?.toResponse(),
        assumedVoltage =
            read.setbacks.lines
                .assumedVoltage(facts.type)
                ?.toAssumed(),
        setback = read.setbacks.setbackOf(this).toResponse(),
        geometry = shape.toGeometry(),
        lineVoltage = facts.type.lineVoltage?.toResponse(),
        lineCurrent = facts.type.lineCurrent?.let { ApiLineCurrent.valueOf(it.name) },
        width = facts.width?.let { ObstacleWidth(it.metres, ObstacleWidth.Unit.M) },
        canopyWidth = facts.canopyWidth?.let { ObstacleCanopyWidth(it.metres, ObstacleCanopyWidth.Unit.M) },
        area = read.revision.areaOf(this)?.let { ObstacleArea(it.squareMetres, ObstacleArea.Unit.M2) },
        length = read.revision.lengthOf(this)?.let { ObstacleLength(it.metres, ObstacleLength.Unit.M) },
    )
