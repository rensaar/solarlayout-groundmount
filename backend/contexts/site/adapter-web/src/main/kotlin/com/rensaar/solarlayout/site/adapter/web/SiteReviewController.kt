package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.site.adapter.web.api.ConfirmMatch
import com.rensaar.solarlayout.site.adapter.web.api.DescribeShape
import com.rensaar.solarlayout.site.adapter.web.api.JoinPoints
import com.rensaar.solarlayout.site.adapter.web.api.MarkShapes
import com.rensaar.solarlayout.site.adapter.web.api.MarkedShapes
import com.rensaar.solarlayout.site.adapter.web.api.ResolveDefect
import com.rensaar.solarlayout.site.adapter.web.api.Site
import com.rensaar.solarlayout.site.adapter.web.api.SiteImport
import com.rensaar.solarlayout.site.adapter.web.api.SiteReviewApi
import com.rensaar.solarlayout.site.adapter.web.api.UndoRepair
import com.rensaar.solarlayout.site.application.MarkAsNew
import com.rensaar.solarlayout.site.application.SiteUseCases
import com.rensaar.solarlayout.site.domain.DefectKind
import com.rensaar.solarlayout.site.domain.Mark
import com.rensaar.solarlayout.site.domain.ObstacleKind
import com.rensaar.solarlayout.site.domain.ShapeDescription
import com.rensaar.solarlayout.web.CurrentActor
import com.rensaar.solarlayout.web.ETags
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.RestController
import com.rensaar.solarlayout.site.application.ConfirmMatch as ConfirmMatchUseCase
import com.rensaar.solarlayout.site.application.DescribeShape as DescribeShapeUseCase
import com.rensaar.solarlayout.site.application.JoinPoints as JoinPointsUseCase
import com.rensaar.solarlayout.site.application.MarkShapes as MarkShapesUseCase
import com.rensaar.solarlayout.site.application.ResolveDefect as ResolveDefectUseCase
import com.rensaar.solarlayout.site.application.UndoRepair as UndoRepairUseCase

/** The review of a draft. Each change gives the import's new summary, with its new ETag. */
@RestController
class SiteReviewController(
    private val site: SiteUseCases,
) : SiteReviewApi {
    override fun markDraftShapes(
        ifMatch: String,
        importId: String,
        markShapes: MarkShapes,
    ): ResponseEntity<MarkedShapes> {
        val command =
            MarkShapesUseCase.Command(
                draft = draftRef(importId, ifMatch),
                selection = markShapes.selection.toSelection(),
                mark = Mark.valueOf(markShapes.mark.name),
                kind = markShapes.type?.let { ObstacleKind.valueOf(it.name) },
            )
        val marked = onSelected { site.mark(CurrentActor.get(), command) }
        return ResponseEntity.ok().eTag(ETags.of(marked.import.version)).body(marked.toResponse())
    }

    override fun joinDraftPoints(
        ifMatch: String,
        importId: String,
        joinPoints: JoinPoints,
    ): ResponseEntity<SiteImport> {
        val command = JoinPointsUseCase.Command(draftRef(importId, ifMatch), joinPoints.selection.toSelection())
        return ok(onSelected { site.joinPoints(CurrentActor.get(), command) })
    }

    override fun resolveDefect(
        ifMatch: String,
        importId: String,
        place: Int,
        resolveDefect: ResolveDefect,
    ): ResponseEntity<SiteImport> {
        val command = ResolveDefectUseCase.Command(draftRef(importId, ifMatch), place, resolveDefect.toResolution())
        return ok(site.resolve(CurrentActor.get(), command))
    }

    override fun undoRepair(
        ifMatch: String,
        importId: String,
        place: Int,
        undoRepair: UndoRepair,
    ): ResponseEntity<SiteImport> {
        val defect = DefectKind.valueOf(undoRepair.defect.name)
        val command = UndoRepairUseCase.Command(draftRef(importId, ifMatch), place, defect)
        return ok(site.undoRepair(CurrentActor.get(), command))
    }

    override fun describeDraftShape(
        ifMatch: String,
        importId: String,
        place: Int,
        describeShape: DescribeShape,
    ): ResponseEntity<SiteImport> {
        val description =
            ShapeDescription(
                describeShape.name,
                describeShape.obstacle?.toDescription(),
                describeShape.setback?.toGiven(),
            )
        val command = DescribeShapeUseCase.Command(draftRef(importId, ifMatch), place, description)
        return ok(site.describe(CurrentActor.get(), command))
    }

    override fun confirmMatch(
        ifMatch: String,
        importId: String,
        place: Int,
        confirmMatch: ConfirmMatch,
    ): ResponseEntity<SiteImport> {
        val command = ConfirmMatchUseCase.Command(draftRef(importId, ifMatch), place, landIdOf(confirmMatch.id))
        return ok(site.confirmMatch(CurrentActor.get(), command))
    }

    override fun markAsNew(
        ifMatch: String,
        importId: String,
        place: Int,
    ): ResponseEntity<SiteImport> =
        ok(site.markAsNew(CurrentActor.get(), MarkAsNew.Command(draftRef(importId, ifMatch), place)))

    override fun confirmSiteImport(
        ifMatch: String,
        importId: String,
    ): ResponseEntity<Site> = ok(site.confirm(CurrentActor.get(), draftRef(importId, ifMatch)))

    override fun checkObstacles(
        ifMatch: String,
        importId: String,
    ): ResponseEntity<SiteImport> = ok(site.checkObstacles(CurrentActor.get(), draftRef(importId, ifMatch)))

    override fun discardSiteImport(
        ifMatch: String,
        importId: String,
    ): ResponseEntity<SiteImport> = ok(site.discard(CurrentActor.get(), draftRef(importId, ifMatch)))
}
