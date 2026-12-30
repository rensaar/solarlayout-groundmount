package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.site.adapter.web.api.KeepSharedLand
import com.rensaar.solarlayout.site.adapter.web.api.OverlapAnswerKind
import com.rensaar.solarlayout.site.adapter.web.api.OverlapAnswers
import com.rensaar.solarlayout.site.adapter.web.api.OverlapAnswersArea
import com.rensaar.solarlayout.site.adapter.web.api.PlotAfterAnswerArea
import com.rensaar.solarlayout.site.adapter.web.api.SiteImport
import com.rensaar.solarlayout.site.adapter.web.api.SiteOverlapsApi
import com.rensaar.solarlayout.site.adapter.web.api.TwoPlots
import com.rensaar.solarlayout.site.application.GetOverlapAnswers
import com.rensaar.solarlayout.site.application.JoinPlots
import com.rensaar.solarlayout.site.application.SiteUseCases
import com.rensaar.solarlayout.site.domain.OverlapAnswer
import com.rensaar.solarlayout.site.domain.PlotAfterAnswer
import com.rensaar.solarlayout.site.domain.SiteImportId
import com.rensaar.solarlayout.web.CurrentActor
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.RestController
import com.rensaar.solarlayout.site.adapter.web.api.OverlapAnswer as ApiOverlapAnswer
import com.rensaar.solarlayout.site.adapter.web.api.PlotAfterAnswer as ApiPlotAfterAnswer
import com.rensaar.solarlayout.site.application.KeepSharedLand as KeepSharedLandUseCase

/**
 * What the user can do with 2 plots that overlap (Q112). Each change gives the
 * import's new summary, with its new ETag.
 */
@RestController
class SiteOverlapsController(
    private val site: SiteUseCases,
) : SiteOverlapsApi {
    override fun getOverlapAnswers(
        importId: String,
        place: Int,
        otherPlace: Int,
    ): ResponseEntity<OverlapAnswers> {
        val query = GetOverlapAnswers.Query(SiteImportId.parse(importId), place, otherPlace)
        return ResponseEntity.ok(site.getOverlapAnswers(CurrentActor.get(), query).toResponse())
    }

    override fun joinPlots(
        ifMatch: String,
        importId: String,
        twoPlots: TwoPlots,
    ): ResponseEntity<SiteImport> {
        val (place, other) = twoPlots.places
        val command = JoinPlots.Command(draftRef(importId, ifMatch), place, other)
        return ok(site.joinPlots(CurrentActor.get(), command))
    }

    override fun keepSharedLand(
        ifMatch: String,
        importId: String,
        keepSharedLand: KeepSharedLand,
    ): ResponseEntity<SiteImport> {
        val (place, other) = keepSharedLand.places
        val loser =
            when (keepSharedLand.keptBy) {
                place -> other
                other -> place
                else -> throw invalid("keptBy")
            }
        val command = KeepSharedLandUseCase.Command(draftRef(importId, ifMatch), keepSharedLand.keptBy, loser)
        return ok(site.keepSharedLand(CurrentActor.get(), command))
    }
}

private fun GetOverlapAnswers.Result.toResponse() =
    OverlapAnswers(
        version = version,
        places = answers.places,
        area = OverlapAnswersArea(answers.area.squareMetres, OverlapAnswersArea.Unit.M2),
        land = answers.land.map { it.toGeometry() },
        cannotKeep = answers.cannotKeep,
        inside = answers.inside,
        answers = answers.answers.map { it.toResponse() },
    )

private fun OverlapAnswer.toResponse() =
    ApiOverlapAnswer(
        kind = OverlapAnswerKind.valueOf(kind.name),
        place = place,
        appliesNow = appliesNow,
        plots = plots.map { it.toResponse() },
        gone = gone,
    )

private fun PlotAfterAnswer.toResponse() =
    ApiPlotAfterAnswer(
        area = PlotAfterAnswerArea(area.squareMetres, PlotAfterAnswerArea.Unit.M2),
        geometry = shape.toGeometry(),
        place = place,
    )
