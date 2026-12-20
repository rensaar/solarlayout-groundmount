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
import com.rensaar.solarlayout.site.domain.acceptObstacles

/** What a draft suggests as the site: its plots, and the obstacles of those it has (Q82). */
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

/** Says which suggested obstacles are obstacles. Each other one is left out (Q82). */
class AcceptObstacles(
    private val drafts: Drafts,
    private val stores: SiteStores,
) : UseCase<AcceptObstacles.Command, ImportReview>(Access.Requires(Permission.SITE_MANAGE)) {
    data class Command(
        val draft: DraftRef,
        val places: Set<Int>,
    )

    override fun execute(
        actor: Actor,
        command: Command,
    ): ImportReview =
        drafts.change(actor, command.draft, "obstacles-accepted") {
            it.draft.acceptObstacles(command.places, stores.siteSuggestions(), it.at)
        }
}
