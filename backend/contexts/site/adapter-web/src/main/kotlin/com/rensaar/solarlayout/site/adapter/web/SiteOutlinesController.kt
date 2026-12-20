package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.site.adapter.web.api.AcceptObstacles
import com.rensaar.solarlayout.site.adapter.web.api.AcceptOutlines
import com.rensaar.solarlayout.site.adapter.web.api.SiteImport
import com.rensaar.solarlayout.site.adapter.web.api.SiteOutlinesApi
import com.rensaar.solarlayout.site.adapter.web.api.SiteSuggestion
import com.rensaar.solarlayout.site.adapter.web.api.SuggestedOutlinePage
import com.rensaar.solarlayout.site.application.ListSuggestedOutlines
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
    override fun listSuggestedOutlines(
        importId: String,
        cursor: String?,
        limit: Int,
    ): ResponseEntity<SuggestedOutlinePage> {
        val query = ListSuggestedOutlines.Query(SiteImportId.parse(importId), cursor?.let(::numberIn) ?: 0, limit)
        val page = site.listOutlines(CurrentActor.get(), query)
        val next =
            page.items.lastOrNull()?.takeIf { page.hasMore }?.let {
                nextPage(SiteOutlinesApi.PATH_LIST_SUGGESTED_OUTLINES, importId, cursorOf(it.number), limit)
            }
        return ResponseEntity.ok(SuggestedOutlinePage(page.items.map { it.toResponse() }, next))
    }

    override fun getSiteSuggestion(importId: String): ResponseEntity<SiteSuggestion> =
        ResponseEntity.ok(site.getSuggestion(CurrentActor.get(), SiteImportId.parse(importId)).toResponse())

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
        val command = AcceptOutlinesUseCase.Command(draftRef(importId, ifMatch), acceptOutlines.numbers.toSet())
        return ok(site.acceptOutlines(CurrentActor.get(), command))
    }
}
