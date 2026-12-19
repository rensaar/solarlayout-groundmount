package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.site.adapter.web.api.SiteImport
import com.rensaar.solarlayout.site.adapter.web.api.SiteUndoApi
import com.rensaar.solarlayout.site.application.SiteUseCases
import com.rensaar.solarlayout.web.CurrentActor
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.RestController

/** Undo and redo in a draft (Q78). Each gives the import's new summary, with its new ETag. */
@RestController
class SiteUndoController(
    private val site: SiteUseCases,
) : SiteUndoApi {
    override fun undoChange(
        ifMatch: String,
        importId: String,
    ): ResponseEntity<SiteImport> = ok(site.undo(CurrentActor.get(), draftRef(importId, ifMatch)))

    override fun redoChange(
        ifMatch: String,
        importId: String,
    ): ResponseEntity<SiteImport> = ok(site.redo(CurrentActor.get(), draftRef(importId, ifMatch)))
}
