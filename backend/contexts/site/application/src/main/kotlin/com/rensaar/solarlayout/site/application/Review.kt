package com.rensaar.solarlayout.site.application

import com.rensaar.solarlayout.application.Access
import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.EventTarget
import com.rensaar.solarlayout.application.NotFound
import com.rensaar.solarlayout.application.RecordedEvent
import com.rensaar.solarlayout.application.StaleVersion
import com.rensaar.solarlayout.application.UseCase
import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.site.domain.ChangeRefused
import com.rensaar.solarlayout.site.domain.DefaultNames
import com.rensaar.solarlayout.site.domain.DefectKind
import com.rensaar.solarlayout.site.domain.LandId
import com.rensaar.solarlayout.site.domain.Mark
import com.rensaar.solarlayout.site.domain.ObstacleDescription
import com.rensaar.solarlayout.site.domain.ObstacleKind
import com.rensaar.solarlayout.site.domain.PassedOver
import com.rensaar.solarlayout.site.domain.Refusal
import com.rensaar.solarlayout.site.domain.Resolution
import com.rensaar.solarlayout.site.domain.Selection
import com.rensaar.solarlayout.site.domain.SiteImport
import com.rensaar.solarlayout.site.domain.SiteImportId
import com.rensaar.solarlayout.site.domain.SiteRevision
import com.rensaar.solarlayout.site.domain.checkObstacles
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
    class Reviewed(
        val draft: SiteImport,
        val current: SiteRevision?,
        val at: Instant,
    )

    fun change(
        actor: Actor,
        ref: DraftRef,
        verb: String,
        change: (Reviewed) -> SiteImport,
    ): ImportReview =
        ports.transactions.write {
            val draft = stores.imports.at(ref)
            val current = stores.startOf(draft)
            val changed = change(Reviewed(draft, current, ports.clock.now()))
            val stored = stores.imports.replace(changed, actor.userId)
            ports.events.record(importEvent(verb, actor, stored))
            stores.review(stored, current)
        }
}

/** Marks shapes as plot, obstacle or left out. */
class MarkShapes(
    private val drafts: Drafts,
) : UseCase<MarkShapes.Command, MarkShapes.Result>(Access.Requires(Permission.SITE_MANAGE)) {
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

    override fun execute(
        actor: Actor,
        command: Command,
    ): Result {
        var passedOver = emptyList<PassedOver>()
        val review =
            drafts.change(actor, command.draft, "shapes-marked") {
                passedOver = it.draft.passedOver(command.selection, command.mark)
                it.draft.mark(command.selection, command.mark, drafts.names, it.at, command.kind)
            }
        return Result(review, passedOver)
    }
}

/** Joins points into 1 plot. */
class JoinPoints(
    private val drafts: Drafts,
) : UseCase<JoinPoints.Command, ImportReview>(Access.Requires(Permission.SITE_MANAGE)) {
    data class Command(
        val draft: DraftRef,
        val points: Selection,
    )

    override fun execute(
        actor: Actor,
        command: Command,
    ): ImportReview =
        drafts.change(actor, command.draft, "points-joined") {
            it.draft.joinPoints(command.points, drafts.names, it.current, it.at)
        }
}

/** Resolves an open defect of the shape at a place. */
class ResolveDefect(
    private val drafts: Drafts,
) : UseCase<ResolveDefect.Command, ImportReview>(Access.Requires(Permission.SITE_MANAGE)) {
    data class Command(
        val draft: DraftRef,
        val place: Int,
        val resolution: Resolution,
    )

    override fun execute(
        actor: Actor,
        command: Command,
    ): ImportReview =
        drafts.change(actor, command.draft, "defect-resolved") {
            it.draft.resolve(command.place, command.resolution, it.current, it.at)
        }
}

/** Undoes a repair of the shape at a place. */
class UndoRepair(
    private val drafts: Drafts,
) : UseCase<UndoRepair.Command, ImportReview>(Access.Requires(Permission.SITE_MANAGE)) {
    data class Command(
        val draft: DraftRef,
        val place: Int,
        val defect: DefectKind,
    )

    override fun execute(
        actor: Actor,
        command: Command,
    ): ImportReview =
        drafts.change(actor, command.draft, "repair-undone") {
            it.draft.undoRepair(command.place, command.defect, it.current, it.at)
        }
}

/** Changes the name of the shape at a place and, for an obstacle, its facts. */
class DescribeShape(
    private val drafts: Drafts,
) : UseCase<DescribeShape.Command, ImportReview>(Access.Requires(Permission.SITE_MANAGE)) {
    data class Command(
        val draft: DraftRef,
        val place: Int,
        val name: String,
        val obstacle: ObstacleDescription? = null,
    )

    override fun execute(
        actor: Actor,
        command: Command,
    ): ImportReview =
        drafts.change(actor, command.draft, "shape-described") {
            it.draft.describe(command.place, command.name, command.obstacle, it.at)
        }
}

/** Says that the shape at a place is a plot or an obstacle of the revision that the draft started from. */
class ConfirmMatch(
    private val drafts: Drafts,
) : UseCase<ConfirmMatch.Command, ImportReview>(Access.Requires(Permission.SITE_MANAGE)) {
    data class Command(
        val draft: DraftRef,
        val place: Int,
        val id: LandId,
    )

    override fun execute(
        actor: Actor,
        command: Command,
    ): ImportReview =
        drafts.change(actor, command.draft, "match-confirmed") {
            val current = it.current ?: throw ChangeRefused(Refusal.NO_SUCH_MATCH)
            it.draft.confirmMatch(command.place, command.id, current, it.at)
        }
}

/** Says that the shape at a place is not what it was matched with, but new. */
class MarkAsNew(
    private val drafts: Drafts,
) : UseCase<MarkAsNew.Command, ImportReview>(Access.Requires(Permission.SITE_MANAGE)) {
    data class Command(
        val draft: DraftRef,
        val place: Int,
    )

    override fun execute(
        actor: Actor,
        command: Command,
    ): ImportReview =
        drafts.change(actor, command.draft, "marked-as-new") {
            it.draft.markAsNew(command.place, drafts.names, it.at)
        }
}

/** Undoes the last change that the user made in a draft (Q78). */
class UndoChange(
    private val drafts: Drafts,
) : UseCase<DraftRef, ImportReview>(Access.Requires(Permission.SITE_MANAGE)) {
    override fun execute(
        actor: Actor,
        command: DraftRef,
    ): ImportReview = drafts.change(actor, command, "change-undone") { it.draft.undo(it.at) }
}

/** Brings back the change that was undone last (Q78). */
class RedoChange(
    private val drafts: Drafts,
) : UseCase<DraftRef, ImportReview>(Access.Requires(Permission.SITE_MANAGE)) {
    override fun execute(
        actor: Actor,
        command: DraftRef,
    ): ImportReview = drafts.change(actor, command, "change-redone") { it.draft.redo(it.at) }
}

/** Says that the obstacles of a draft are complete (A61). */
class CheckObstacles(
    private val drafts: Drafts,
) : UseCase<DraftRef, ImportReview>(Access.Requires(Permission.SITE_MANAGE)) {
    override fun execute(
        actor: Actor,
        command: DraftRef,
    ): ImportReview = drafts.change(actor, command, "obstacles-checked") { it.draft.checkObstacles(it.at) }
}

/** Discards a draft. It can still be read. */
class DiscardSiteImport(
    private val drafts: Drafts,
) : UseCase<DraftRef, ImportReview>(Access.Requires(Permission.SITE_MANAGE)) {
    override fun execute(
        actor: Actor,
        command: DraftRef,
    ): ImportReview = drafts.change(actor, command, "discarded") { it.draft.discard(it.at) }
}
