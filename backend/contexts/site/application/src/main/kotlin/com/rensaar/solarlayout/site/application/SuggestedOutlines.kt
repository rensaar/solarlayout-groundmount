package com.rensaar.solarlayout.site.application

import com.rensaar.solarlayout.application.Access
import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.NotFound
import com.rensaar.solarlayout.application.Page
import com.rensaar.solarlayout.application.UseCase
import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.site.domain.AreaShape
import com.rensaar.solarlayout.site.domain.OutlineMatch
import com.rensaar.solarlayout.site.domain.Selection
import com.rensaar.solarlayout.site.domain.SiteImport
import com.rensaar.solarlayout.site.domain.SiteImportId
import com.rensaar.solarlayout.site.domain.SuggestedOutline
import com.rensaar.solarlayout.site.domain.acceptOutlines
import com.rensaar.solarlayout.site.domain.isAccepted
import com.rensaar.solarlayout.site.domain.leaveOutRest
import com.rensaar.solarlayout.site.domain.nameOf
import com.rensaar.solarlayout.site.domain.outlineMatches
import com.rensaar.solarlayout.site.domain.placeOf
import com.rensaar.solarlayout.site.domain.shapeOf

/** 1 page of the outlines that a draft suggests as plots, the largest first (Q68, Q69). */
class ListSuggestedOutlines(
    private val stores: SiteStores,
    private val ports: CommonPorts,
) : UseCase<ListSuggestedOutlines.Query, Page<ListSuggestedOutlines.Item>>(Access.Requires(Permission.SITE_READ)) {
    /** The page after the first [after] outlines. */
    data class Query(
        val importId: SiteImportId,
        val after: Int,
        val limit: Int,
    )

    /**
     * The [outline] with its [number], from 1 for the largest, and what the
     * draft makes of it: its [name], its [place] among the shapes, the
     * [shape] to draw, whether it [isAccepted] as a plot, and the plot of the
     * current revision that it [match]es, if any.
     */
    data class Item(
        val number: Int,
        val outline: SuggestedOutline,
        val name: String?,
        val place: Int?,
        val shape: AreaShape,
        val isAccepted: Boolean,
        val match: OutlineMatch?,
    )

    override fun execute(
        actor: Actor,
        command: Query,
    ): Page<Item> {
        val (import, startedFrom) =
            ports.transactions.read {
                val import = stores.imports.find(command.importId) ?: throw NotFound("site import ${command.importId}")
                import to stores.startOf(import)
            }
        val matches = startedFrom?.let(import::outlineMatches).orEmpty()
        val numbered = import.suggestedOutlines.withIndex().drop(command.after)
        // 1 more than the page: it only says whether more follow.
        val items =
            numbered.take(command.limit + 1).map { (index, outline) ->
                import.item(index + 1, outline, matches[outline])
            }
        return Page.of(items, command.limit)
    }

    private fun SiteImport.item(
        number: Int,
        outline: SuggestedOutline,
        match: OutlineMatch?,
    ) = Item(
        number,
        outline,
        nameOf(outline),
        placeOf(outline),
        shapeOf(outline),
        isAccepted(outline),
        match,
    )
}

/** The places of the shapes that a change of the same map area would take (A27). */
class ListShapesInMapArea(
    private val stores: SiteStores,
    private val ports: CommonPorts,
) : UseCase<ListShapesInMapArea.Query, List<Int>>(Access.Requires(Permission.SITE_READ)) {
    data class Query(
        val importId: SiteImportId,
        val area: Selection.MapArea,
    )

    override fun execute(
        actor: Actor,
        command: Query,
    ): List<Int> {
        val import = ports.transactions.read { stores.imports.find(command.importId) }
        if (import == null) throw NotFound("site import ${command.importId}")
        return import.shapes.filter(command.area::selects).map { it.place }
    }
}

/** Says which suggested outlines are the land: they become plots, and each other one is left out (Q68, A57). */
class AcceptOutlines(
    private val drafts: Drafts,
) : UseCase<AcceptOutlines.Command, ImportReview>(Access.Requires(Permission.SITE_MANAGE)) {
    data class Command(
        val draft: DraftRef,
        val numbers: Set<Int>,
    )

    override fun execute(
        actor: Actor,
        command: Command,
    ): ImportReview =
        drafts.change(actor, command.draft, "outlines-accepted") {
            it.draft.acceptOutlines(command.numbers, drafts.names, it.current, it.at)
        }
}

/** Leaves out each shape inside the plot at a place that has no mark yet (Q71). */
class LeaveOutRest(
    private val drafts: Drafts,
) : UseCase<LeaveOutRest.Command, ImportReview>(Access.Requires(Permission.SITE_MANAGE)) {
    data class Command(
        val draft: DraftRef,
        val place: Int,
    )

    override fun execute(
        actor: Actor,
        command: Command,
    ): ImportReview =
        drafts.change(actor, command.draft, "rest-left-out") { it.draft.leaveOutRest(command.place, it.at) }
}
