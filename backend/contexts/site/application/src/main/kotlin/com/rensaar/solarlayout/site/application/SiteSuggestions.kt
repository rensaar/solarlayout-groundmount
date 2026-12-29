package com.rensaar.solarlayout.site.application

import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.NotFound
import com.rensaar.solarlayout.site.domain.SiteImport
import com.rensaar.solarlayout.site.domain.SiteImportId
import com.rensaar.solarlayout.site.domain.SiteSuggestion
import com.rensaar.solarlayout.site.domain.SuggestedOutline
import com.rensaar.solarlayout.site.domain.acceptObstacles

/** What a draft suggests as the site: its plots, and the obstacles of those it has (Q82). */
class GetSiteSuggestion(
    gate: ProjectGate,
    private val stores: SiteStores,
    private val ports: CommonPorts,
) : SiteOperation<SiteImportId, GetSiteSuggestion.Result>(gate, Effect.READS, Subject::OfImport) {
    /** The [suggestion] with the [import] whose outlines and shapes it names, and those that are [chosen] now. */
    class Result(
        val import: SiteImport,
        val suggestion: SiteSuggestion,
        val chosen: List<SuggestedOutline>,
    )

    override fun run(
        actor: Actor,
        command: SiteImportId,
    ): Result {
        val (import, suggestions) =
            ports.transactions.read {
                val suggestions = stores.siteSuggestions()
                val import = stores.imports.find(command) ?: throw NotFound("site import $command")
                import to suggestions
            }
        return Result(import, suggestions.suggestFor(import), suggestions.chosenIn(import))
    }
}

/** Says which suggested obstacles are obstacles. Each other one is left out (Q82). */
class AcceptObstacles(
    gate: ProjectGate,
    private val drafts: Drafts,
) : SiteOperation<AcceptObstacles.Command, ImportReview>(gate, Effect.CHANGES, { Subject.OfImport(it.draft.id) }) {
    data class Command(
        val draft: DraftRef,
        val places: Set<Int>,
    )

    override fun run(
        actor: Actor,
        command: Command,
    ): ImportReview =
        drafts.change(actor, command.draft, "obstacles-accepted") {
            it.draft.acceptObstacles(command.places, it.basis.suggestions, it.at)
        }
}
