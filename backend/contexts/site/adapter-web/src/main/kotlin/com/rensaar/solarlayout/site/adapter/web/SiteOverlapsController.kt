package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.site.adapter.web.api.KeepSharedLand
import com.rensaar.solarlayout.site.adapter.web.api.SiteImport
import com.rensaar.solarlayout.site.adapter.web.api.SiteOverlapsApi
import com.rensaar.solarlayout.site.adapter.web.api.TwoPlots
import com.rensaar.solarlayout.site.application.JoinPlots
import com.rensaar.solarlayout.site.application.SiteUseCases
import com.rensaar.solarlayout.web.CurrentActor
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.RestController
import com.rensaar.solarlayout.site.application.KeepSharedLand as KeepSharedLandUseCase

/** What the user does with 2 plots that overlap (Q112). Each gives the import's new summary, with its new ETag. */
@RestController
class SiteOverlapsController(
    private val site: SiteUseCases,
) : SiteOverlapsApi {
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
