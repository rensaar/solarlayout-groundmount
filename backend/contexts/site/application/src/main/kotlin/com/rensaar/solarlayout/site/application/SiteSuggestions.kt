package com.rensaar.solarlayout.site.application

import com.rensaar.solarlayout.application.Access
import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.NotFound
import com.rensaar.solarlayout.application.UseCase
import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.site.domain.SiteImport
import com.rensaar.solarlayout.site.domain.SiteImportId
import com.rensaar.solarlayout.site.domain.SiteSuggestion
import com.rensaar.solarlayout.site.domain.acceptSuggestion

/** What a draft suggests as the site: its plots and its obstacles (Q82). */
class GetSiteSuggestion(
    private val stores: SiteStores,
    private val ports: CommonPorts,
) : UseCase<SiteImportId, GetSiteSuggestion.Result>(Access.Requires(Permission.SITE_READ)) {
    /** The [suggestion] with the [import] whose outlines and shapes it names. */
    class Result(
        val import: SiteImport,
        val suggestion: SiteSuggestion,
    )

    override fun execute(
        actor: Actor,
        command: SiteImportId,
    ): Result {
        val (import, suggestions) =
            ports.transactions.read {
                val import = stores.imports.find(command) ?: throw NotFound("site import $command")
                import to stores.siteSuggestions()
            }
        return Result(import, suggestions.suggestFor(import))
    }
}

/** Takes all that a draft suggests, as 1 change (Q84). */
class AcceptSuggestion(
    private val drafts: Drafts,
    private val stores: SiteStores,
) : UseCase<DraftRef, ImportReview>(Access.Requires(Permission.SITE_MANAGE)) {
    override fun execute(
        actor: Actor,
        command: DraftRef,
    ): ImportReview =
        drafts.change(actor, command, "suggestion-accepted") {
            it.draft.acceptSuggestion(stores.siteSuggestions(), drafts.names, it.current, it.at)
        }
}
