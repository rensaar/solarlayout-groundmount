package com.rensaar.solarlayout.site.application

import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.NotFound
import com.rensaar.solarlayout.site.domain.AreaShape
import com.rensaar.solarlayout.site.domain.DefaultNames
import com.rensaar.solarlayout.site.domain.Selection
import com.rensaar.solarlayout.site.domain.SiteImport
import com.rensaar.solarlayout.site.domain.SiteImportId
import com.rensaar.solarlayout.site.domain.SuggestedOutline
import com.rensaar.solarlayout.site.domain.TickedPlots
import com.rensaar.solarlayout.site.domain.TooMuchLand
import com.rensaar.solarlayout.site.domain.acceptLand
import com.rensaar.solarlayout.site.domain.insideOutlines
import com.rensaar.solarlayout.site.domain.isAccepted
import com.rensaar.solarlayout.site.domain.nameOf
import com.rensaar.solarlayout.site.domain.placeOf
import com.rensaar.solarlayout.site.domain.selected
import com.rensaar.solarlayout.site.domain.shapeOf
import com.rensaar.solarlayout.site.domain.tooMuchLandWith

/** The outlines that a draft suggests as plots, the largest first (Q68, Q69). */
class ListSuggestedOutlines(
    gate: ProjectGate,
    private val stores: SiteStores,
    private val ports: CommonPorts,
) : SiteOperation<SiteImportId, ListSuggestedOutlines.Result>(gate, Effect.READS, Subject::OfImport) {
    /** The outlines of the import at this [version]. */
    data class Result(
        val version: Long,
        val items: List<Item>,
    )

    /**
     * The [outline] with its [number], from 1 for the largest, and what the
     * draft makes of it: its [name], its [place] among the shapes, the
     * [shape] to draw, and whether it [isAccepted] as a plot.
     */
    data class Item(
        val number: Int,
        val outline: SuggestedOutline,
        val name: String?,
        val place: Int?,
        val shape: AreaShape,
        val isAccepted: Boolean,
        /** The places of the shapes inside it that can be plots of their own (A162). */
        val inside: List<Int>,
    )

    override fun run(
        actor: Actor,
        command: SiteImportId,
    ): Result {
        val import =
            ports.transactions.read { stores.imports.find(command) } ?: throw NotFound("site import $command")
        val inside = import.insideOutlines()
        val items =
            import.suggestedOutlines.mapIndexed { index, outline ->
                import.item(index + 1, outline, inside[outline].orEmpty())
            }
        return Result(import.version, items)
    }

    private fun SiteImport.item(
        number: Int,
        outline: SuggestedOutline,
        inside: List<Int>,
    ) = Item(
        number,
        outline,
        nameOf(outline),
        placeOf(outline),
        shapeOf(outline),
        isAccepted(outline),
        inside,
    )
}

/** The places of the shapes that a change of the same map area would take (A27). */
class ListShapesInMapArea(
    gate: ProjectGate,
    private val stores: SiteStores,
    private val ports: CommonPorts,
) : SiteOperation<ListShapesInMapArea.Query, List<Int>>(gate, Effect.READS, { Subject.OfImport(it.importId) }) {
    data class Query(
        val importId: SiteImportId,
        val area: Selection.MapArea,
    )

    override fun run(
        actor: Actor,
        command: Query,
    ): List<Int> {
        val import = ports.transactions.read { stores.imports.find(command.importId) }
        if (import == null) throw NotFound("site import ${command.importId}")
        return import.selected(command.area).map { it.place }
    }
}

/** Whether the plots that the user ticked would have too much land, before they choose them (Q117). */
class CheckLand(
    gate: ProjectGate,
    private val stores: SiteStores,
    private val names: DefaultNames,
    private val ports: CommonPorts,
) : SiteOperation<CheckLand.Query, TooMuchLand?>(gate, Effect.READS, { Subject.OfImport(it.importId) }) {
    data class Query(
        val importId: SiteImportId,
        val ticked: TickedPlots,
    )

    override fun run(
        actor: Actor,
        command: Query,
    ): TooMuchLand? {
        // The words first: a query after thousands of shapes costs far more (ReviewBasis).
        val (words, import) =
            ports.transactions.read { stores.obstacleWords() to stores.imports.find(command.importId) }
        if (import == null) throw NotFound("site import ${command.importId}")
        return import.tooMuchLandWith(command.ticked, stores.areaLimit, words, names, ports.clock.now())
    }
}

/** Says which outlines and shapes are the land. They become plots, and other outlines are left out (Q68, A161). */
class AcceptOutlines(
    gate: ProjectGate,
    private val drafts: Drafts,
) : SiteOperation<AcceptOutlines.Command, ImportReview>(gate, Effect.CHANGES, { Subject.OfImport(it.draft.id) }) {
    data class Command(
        val draft: DraftRef,
        val land: TickedPlots,
    )

    override fun run(
        actor: Actor,
        command: Command,
    ): ImportReview =
        drafts.choosePlots(actor, command.draft, "outlines-accepted") {
            it.draft.acceptLand(command.land, it.basis.words, drafts.names, it.current, it.at)
        }
}
