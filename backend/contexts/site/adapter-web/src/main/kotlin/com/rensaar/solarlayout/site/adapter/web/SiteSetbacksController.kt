package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.site.adapter.web.api.GivenSetback
import com.rensaar.solarlayout.site.adapter.web.api.SiteImport
import com.rensaar.solarlayout.site.adapter.web.api.SiteSetbacksApi
import com.rensaar.solarlayout.site.application.GivePlotSetback
import com.rensaar.solarlayout.site.application.SiteUseCases
import com.rensaar.solarlayout.web.CurrentActor
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.RestController

/** The setback that a draft gives all plots of the site. A change gives the import's new summary and ETag. */
@RestController
class SiteSetbacksController(
    private val site: SiteUseCases,
) : SiteSetbacksApi {
    override fun givePlotSetback(
        ifMatch: String,
        importId: String,
        givenSetback: GivenSetback,
    ): ResponseEntity<SiteImport> {
        val command = GivePlotSetback.Command(draftRef(importId, ifMatch), givenSetback.toGiven())
        return ok(site.givePlotSetback(CurrentActor.get(), command))
    }
}
