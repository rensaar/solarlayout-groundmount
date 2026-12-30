package com.rensaar.solarlayout.site.application

import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.EventTarget
import com.rensaar.solarlayout.application.NotFound
import com.rensaar.solarlayout.application.RecordedEvent
import com.rensaar.solarlayout.application.StaleVersion
import com.rensaar.solarlayout.site.domain.ChangeRefused
import com.rensaar.solarlayout.site.domain.DefaultNames
import com.rensaar.solarlayout.site.domain.DefectKind
import com.rensaar.solarlayout.site.domain.GivenSetback
import com.rensaar.solarlayout.site.domain.LandId
import com.rensaar.solarlayout.site.domain.Mark
import com.rensaar.solarlayout.site.domain.ObstacleKind
import com.rensaar.solarlayout.site.domain.PassedOver
import com.rensaar.solarlayout.site.domain.Refusal
import com.rensaar.solarlayout.site.domain.Resolution
import com.rensaar.solarlayout.site.domain.Selection
import com.rensaar.solarlayout.site.domain.ShapeDescription
import com.rensaar.solarlayout.site.domain.SiteImport
import com.rensaar.solarlayout.site.domain.SiteImportId
import com.rensaar.solarlayout.site.domain.StartingFacts
import com.rensaar.solarlayout.site.domain.checkObstacles
import com.rensaar.solarlayout.site.domain.givePlotSetback
import com.rensaar.solarlayout.site.domain.joinPlots
import com.rensaar.solarlayout.site.domain.keepSharedLand
import com.rensaar.solarlayout.site.domain.passedOver
import com.rensaar.solarlayout.site.domain.redo
import com.rensaar.solarlayout.site.domain.undo
import java.time.Instant

/** The draft that a change is for, at the version the client last read. */
data class DraftRef(
    val id: SiteImportId,
    val expectedVersion: Long,
)

/** This import at its version, for the next change. */
fun SiteImport.ref() = DraftRef(id, version)

internal fun SiteImportRepository.at(draft: DraftRef): SiteImport {
    val import = find(draft.id) ?: throw NotFound("site import ${draft.id}")
    if (import.version != draft.expectedVersion) {
        throw StaleVersion("site import ${draft.id} is at ${import.version}, not ${draft.expectedVersion}")
    }
    return import
}

internal fun importEvent(
    verb: String,
    actor: Actor,
    import: SiteImport,
    details: Map<String, String> = emptyMap(),
) = RecordedEvent(
    action = "site-import.$verb",
    tenantId = import.tenantId,
    actorId = actor.userId,
    target = EventTarget("site-import", import.id.toString()),
    occurredAt = import.updatedAt,
    details = details,
)

/** Reads a draft, stores what a change makes of it, and records the event, in 1 transaction. */
class Drafts(
    private val stores: SiteStores,
    val names: DefaultNames,
    private val ports: CommonPorts,
) {
    /** What a change starts from: the draft, the revision that it started from, and the time. */
    class Reviewed internal constructor(
        val draft: SiteImport,
        internal val basis: ReviewBasis,
        val at: Instant,
    ) {
        val current get() = basis.startedFrom
    }

    /** What a shape starts with when it is new land after all. */
    fun starting(reviewed: Reviewed) = StartingFacts(reviewed.basis.suggestions, names)

    fun change(
        actor: Actor,
        ref: DraftRef,
        verb: String,
        change: (Reviewed) -> SiteImport,
    ): ImportReview =
        ports.transactions.write {
            val basis = stores.basisOf(stores.imports.overview(ref.id) ?: throw NotFound("site import ${ref.id}"))
            val draft = stores.imports.at(ref)
            val changed = change(Reviewed(draft, basis, ports.clock.now()))
            val stored = stores.imports.replace(changed, actor.userId)
            ports.events.record(importEvent(verb, actor, stored))
            val reviewed = stored.reviewed(basis)
            val review = reviewed.review(basis)
            // An import from a file can change thousands of facts at once, so its facts are read again.
            if (draft.source.editedFrom == null) return@write review
            review.copy(changedFacts = reviewed.changedSince(draft.reviewed(basis), basis, review.readiness))
        }
}

/** As [Drafts.change], when the user chooses plots: too much land is refused (Q117, A151). */
internal fun Drafts.choosePlots(
    actor: Actor,
    ref: DraftRef,
    verb: String,
    choose: (Drafts.Reviewed) -> SiteImport,
) = change(actor, ref, verb) { choose(it).also { chosen -> it.basis.limit.check(it.draft, chosen) } }

/** Marks shapes as plot, obstacle or left out. */
class MarkShapes(
    gate: ProjectGate,
    private val drafts: Drafts,
) : SiteOperation<MarkShapes.Command, MarkShapes.Result>(gate, Effect.CHANGES, { Subject.OfImport(it.draft.id) }) {
    data class Command(
        val draft: DraftRef,
        val selection: Selection,
        val mark: Mark,
        /** The type that the shapes get, when the mark makes them obstacles. */
        val kind: ObstacleKind? = null,
    )

    /** The [review] after the change, and the shapes of the selection that were [passedOver], by cause (A27). */
    data class Result(
        val review: ImportReview,
        val passedOver: List<PassedOver>,
    ) {
        val import get() = review.import
    }

    override fun run(
        actor: Actor,
        command: Command,
    ): Result {
        var passedOver = emptyList<PassedOver>()
        val review =
            drafts.choosePlots(actor, command.draft, "shapes-marked") {
                passedOver = it.draft.passedOver(command.selection, command.mark, command.kind)
                it.draft.mark(command.selection, command.mark, drafts.names, it.at, command.kind)
            }
        return Result(review, passedOver)
    }
}

/** Joins points into 1 plot. */
class JoinPoints(
    gate: ProjectGate,
    private val drafts: Drafts,
) : SiteOperation<JoinPoints.Command, ImportReview>(gate, Effect.CHANGES, { Subject.OfImport(it.draft.id) }) {
    data class Command(
        val draft: DraftRef,
        val points: Selection,
    )

    override fun run(
        actor: Actor,
        command: Command,
    ): ImportReview =
        drafts.choosePlots(actor, command.draft, "points-joined") {
            it.draft.joinPoints(command.points, drafts.names, it.current, it.at)
        }
}

/** Joins 2 plots that overlap into 1 plot (Q112). */
class JoinPlots(
    gate: ProjectGate,
    private val drafts: Drafts,
) : SiteOperation<JoinPlots.Command, ImportReview>(gate, Effect.CHANGES, { Subject.OfImport(it.draft.id) }) {
    data class Command(
        val draft: DraftRef,
        val place: Int,
        val other: Int,
    )

    override fun run(
        actor: Actor,
        command: Command,
    ): ImportReview =
        drafts.change(actor, command.draft, "plots-joined") {
            it.draft.joinPlots(command.place, command.other, it.current, it.at)
        }
}

/** Says which of 2 plots that overlap keeps the land that they share (Q112). */
class KeepSharedLand(
    gate: ProjectGate,
    private val drafts: Drafts,
) : SiteOperation<KeepSharedLand.Command, ImportReview>(gate, Effect.CHANGES, { Subject.OfImport(it.draft.id) }) {
    data class Command(
        val draft: DraftRef,
        val keeper: Int,
        val other: Int,
    )

    override fun run(
        actor: Actor,
        command: Command,
    ): ImportReview =
        drafts.change(actor, command.draft, "shared-land-kept") {
            it.draft.keepSharedLand(command.keeper, command.other, it.current, it.at)
        }
}

/** Resolves an open defect of the shape at a place. */
class ResolveDefect(
    gate: ProjectGate,
    private val drafts: Drafts,
) : SiteOperation<ResolveDefect.Command, ImportReview>(gate, Effect.CHANGES, { Subject.OfImport(it.draft.id) }) {
    data class Command(
        val draft: DraftRef,
        val place: Int,
        val resolution: Resolution,
    )

    override fun run(
        actor: Actor,
        command: Command,
    ): ImportReview =
        drafts.change(actor, command.draft, "defect-resolved") {
            it.draft.resolve(command.place, command.resolution, it.current, drafts.starting(it), it.at)
        }
}

/** Undoes a repair of the shape at a place. */
class UndoRepair(
    gate: ProjectGate,
    private val drafts: Drafts,
) : SiteOperation<UndoRepair.Command, ImportReview>(gate, Effect.CHANGES, { Subject.OfImport(it.draft.id) }) {
    data class Command(
        val draft: DraftRef,
        val place: Int,
        val defect: DefectKind,
    )

    override fun run(
        actor: Actor,
        command: Command,
    ): ImportReview =
        drafts.change(actor, command.draft, "repair-undone") {
            it.draft.undoRepair(command.place, command.defect, it.current, drafts.starting(it), it.at)
        }
}

/** Changes the name and the setback of the shape at a place and, for an obstacle, its facts. */
class DescribeShape(
    gate: ProjectGate,
    private val drafts: Drafts,
) : SiteOperation<DescribeShape.Command, ImportReview>(gate, Effect.CHANGES, { Subject.OfImport(it.draft.id) }) {
    data class Command(
        val draft: DraftRef,
        val place: Int,
        val description: ShapeDescription,
    )

    override fun run(
        actor: Actor,
        command: Command,
    ): ImportReview =
        drafts.change(actor, command.draft, "shape-described") {
            it.draft.describe(command.place, command.description, it.basis.setbacks, it.at)
        }
}

/** Gives the site 1 setback for all its plots, or takes it away. */
class GivePlotSetback(
    gate: ProjectGate,
    private val drafts: Drafts,
) : SiteOperation<GivePlotSetback.Command, ImportReview>(gate, Effect.CHANGES, { Subject.OfImport(it.draft.id) }) {
    data class Command(
        val draft: DraftRef,
        val setback: GivenSetback,
    )

    override fun run(
        actor: Actor,
        command: Command,
    ): ImportReview =
        drafts.change(actor, command.draft, "plot-setback-given") { it.draft.givePlotSetback(command.setback, it.at) }
}

/** Says that the shape at a place is a plot or an obstacle of the revision that the draft started from. */
class ConfirmMatch(
    gate: ProjectGate,
    private val drafts: Drafts,
) : SiteOperation<ConfirmMatch.Command, ImportReview>(gate, Effect.CHANGES, { Subject.OfImport(it.draft.id) }) {
    data class Command(
        val draft: DraftRef,
        val place: Int,
        val id: LandId,
    )

    override fun run(
        actor: Actor,
        command: Command,
    ): ImportReview =
        drafts.choosePlots(actor, command.draft, "match-confirmed") {
            val current = it.current ?: throw ChangeRefused(Refusal.NO_SUCH_MATCH)
            it.draft.confirmMatch(command.place, command.id, current, drafts.starting(it), it.at)
        }
}

/** Says that the shape at a place is not what it was matched with, but new. */
class MarkAsNew(
    gate: ProjectGate,
    private val drafts: Drafts,
) : SiteOperation<MarkAsNew.Command, ImportReview>(gate, Effect.CHANGES, { Subject.OfImport(it.draft.id) }) {
    data class Command(
        val draft: DraftRef,
        val place: Int,
    )

    override fun run(
        actor: Actor,
        command: Command,
    ): ImportReview =
        drafts.change(actor, command.draft, "marked-as-new") {
            it.draft.markAsNew(command.place, drafts.starting(it), it.at)
        }
}

/** Undoes the last change that the user made in a draft (Q78). */
class UndoChange(
    gate: ProjectGate,
    private val drafts: Drafts,
) : SiteOperation<DraftRef, ImportReview>(gate, Effect.CHANGES, { Subject.OfImport(it.id) }) {
    override fun run(
        actor: Actor,
        command: DraftRef,
    ): ImportReview = drafts.change(actor, command, "change-undone") { it.draft.undo(it.at) }
}

/** Brings back the change that was undone last (Q78). */
class RedoChange(
    gate: ProjectGate,
    private val drafts: Drafts,
) : SiteOperation<DraftRef, ImportReview>(gate, Effect.CHANGES, { Subject.OfImport(it.id) }) {
    override fun run(
        actor: Actor,
        command: DraftRef,
    ): ImportReview = drafts.change(actor, command, "change-redone") { it.draft.redo(it.at) }
}

/** Says that the obstacles of a draft are complete (A61). */
class CheckObstacles(
    gate: ProjectGate,
    private val drafts: Drafts,
) : SiteOperation<DraftRef, ImportReview>(gate, Effect.CHANGES, { Subject.OfImport(it.id) }) {
    override fun run(
        actor: Actor,
        command: DraftRef,
    ): ImportReview = drafts.change(actor, command, "obstacles-checked") { it.draft.checkObstacles(it.at) }
}

/** Discards a draft. It can still be read. */
class DiscardSiteImport(
    gate: ProjectGate,
    private val drafts: Drafts,
) : SiteOperation<DraftRef, ImportReview>(gate, Effect.CHANGES, { Subject.OfImport(it.id) }) {
    override fun run(
        actor: Actor,
        command: DraftRef,
    ): ImportReview = drafts.change(actor, command, "discarded") { it.draft.discard(it.at) }
}
