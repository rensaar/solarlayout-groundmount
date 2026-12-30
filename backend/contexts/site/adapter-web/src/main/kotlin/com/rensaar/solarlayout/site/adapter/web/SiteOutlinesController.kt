package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.site.adapter.web.api.AcceptObstacles
import com.rensaar.solarlayout.site.adapter.web.api.AcceptOutlines
import com.rensaar.solarlayout.site.adapter.web.api.LandCheck
import com.rensaar.solarlayout.site.adapter.web.api.SiteImport
import com.rensaar.solarlayout.site.adapter.web.api.SiteOutlinesApi
import com.rensaar.solarlayout.site.adapter.web.api.SiteSuggestion
import com.rensaar.solarlayout.site.adapter.web.api.SuggestedOutlines
import com.rensaar.solarlayout.site.adapter.web.api.TickedPlots
import com.rensaar.solarlayout.site.application.CheckLand
import com.rensaar.solarlayout.site.application.SiteUseCases
import com.rensaar.solarlayout.site.domain.SiteImportId
import com.rensaar.solarlayout.web.CurrentActor
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.RestController
import com.rensaar.solarlayout.site.application.AcceptObstacles as AcceptObstaclesUseCase
import com.rensaar.solarlayout.site.application.AcceptOutlines as AcceptOutlinesUseCase

/** The outlines that a draft suggests as plots, and the whole site that it suggests. */
@RestController
class SiteOutlinesController(
    private val site: SiteUseCases,
) : SiteOutlinesApi {
    override fun listSuggestedOutlines(importId: String): ResponseEntity<SuggestedOutlines> {
        val found = site.listOutlines(CurrentActor.get(), SiteImportId.parse(importId))
        return ResponseEntity.ok(SuggestedOutlines(found.version, found.items.map { it.toResponse() }))
    }

    override fun getSiteSuggestion(importId: String): ResponseEntity<SiteSuggestion> =
        ResponseEntity.ok(site.getSuggestion(CurrentActor.get(), SiteImportId.parse(importId)).toResponse())

    override fun checkLand(
        importId: String,
        tickedPlots: TickedPlots,
    ): ResponseEntity<LandCheck> {
        val query = CheckLand.Query(SiteImportId.parse(importId), tickedPlots.toDomain())
        val tooMuchLand = onSelected("places") { site.checkLand(CurrentActor.get(), query) }
        return ResponseEntity.ok(LandCheck(tooMuchLand?.toResponse()))
    }

    override fun acceptObstacles(
        ifMatch: String,
        importId: String,
        acceptObstacles: AcceptObstacles,
    ): ResponseEntity<SiteImport> {
        val command = AcceptObstaclesUseCase.Command(draftRef(importId, ifMatch), acceptObstacles.places.toSet())
        return ok(site.acceptObstacles(CurrentActor.get(), command))
    }

    override fun acceptOutlines(
        ifMatch: String,
        importId: String,
        acceptOutlines: AcceptOutlines,
    ): ResponseEntity<SiteImport> {
        val command = AcceptOutlinesUseCase.Command(draftRef(importId, ifMatch), acceptOutlines.toDomain())
        return ok(onSelected("places") { site.acceptOutlines(CurrentActor.get(), command) })
    }
}
