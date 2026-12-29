package com.rensaar.solarlayout.site.application

import com.rensaar.solarlayout.application.Access
import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.UseCase
import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.site.domain.DrawnShapeProblem
import com.rensaar.solarlayout.site.domain.ObstacleKind
import com.rensaar.solarlayout.site.domain.SetbackRules
import com.rensaar.solarlayout.site.domain.Shape
import com.rensaar.solarlayout.site.domain.WayToDraw
import com.rensaar.solarlayout.site.domain.addObstacle
import com.rensaar.solarlayout.site.domain.bringBackObstacle
import com.rensaar.solarlayout.site.domain.problemOf
import com.rensaar.solarlayout.site.domain.redrawObstacle
import com.rensaar.solarlayout.site.domain.removeObstacle
import com.rensaar.solarlayout.site.domain.waysToDraw

/** Adds an obstacle drawn by hand to a draft without a file (Q87). */
class AddObstacle(
    gate: ProjectGate,
    private val drafts: Drafts,
) : SiteOperation<AddObstacle.Command, AddObstacle.Result>(gate, Effect.CHANGES, { Subject.OfImport(it.draft.id) }) {
    data class Command(
        val draft: DraftRef,
        val kind: ObstacleKind,
        val shape: Shape,
    )

    /** The [review] after the change, and the new obstacle's [place]. */
    data class Result(
        val review: ImportReview,
        val place: Int,
    )

    override fun run(
        actor: Actor,
        command: Command,
    ): Result {
        val review =
            drafts.change(actor, command.draft, "obstacle-added") {
                it.draft.addObstacle(command.kind, command.shape, drafts.names, it.at)
            }
        return Result(
            review,
            review.import.shapes
                .last()
                .place,
        )
    }
}

/** Draws an obstacle that was added by hand again (A85). */
class RedrawObstacle(
    gate: ProjectGate,
    private val drafts: Drafts,
) : SiteOperation<RedrawObstacle.Command, ImportReview>(gate, Effect.CHANGES, { Subject.OfImport(it.draft.id) }) {
    data class Command(
        val draft: DraftRef,
        val place: Int,
        val shape: Shape,
    )

    override fun run(
        actor: Actor,
        command: Command,
    ): ImportReview =
        drafts.change(actor, command.draft, "obstacle-redrawn") {
            it.draft.redrawObstacle(command.place, command.shape, it.at)
        }
}

/** Removes an obstacle from a draft (Q87). */
class RemoveObstacle(
    gate: ProjectGate,
    private val drafts: Drafts,
) : SiteOperation<RemoveObstacle.Command, ImportReview>(gate, Effect.CHANGES, { Subject.OfImport(it.draft.id) }) {
    data class Command(
        val draft: DraftRef,
        val place: Int,
    )

    override fun run(
        actor: Actor,
        command: Command,
    ): ImportReview =
        drafts.change(actor, command.draft, "obstacle-removed") { it.draft.removeObstacle(command.place, it.at) }
}

/** Brings back an obstacle that was removed in a draft. */
class BringBackObstacle(
    gate: ProjectGate,
    private val drafts: Drafts,
) : SiteOperation<BringBackObstacle.Command, ImportReview>(gate, Effect.CHANGES, { Subject.OfImport(it.draft.id) }) {
    data class Command(
        val draft: DraftRef,
        val place: Int,
    )

    override fun run(
        actor: Actor,
        command: Command,
    ): ImportReview =
        drafts.change(actor, command.draft, "obstacle-brought-back") {
            it.draft.bringBackObstacle(command.place, it.at)
        }
}

/**
 * Each obstacle type with its ways to draw, in the order to list them, and the
 * setback rules, which know the standard voltages. It is the same for every
 * project.
 */
class ListObstacleTypes(
    private val stores: SiteStores,
    private val ports: CommonPorts,
) : UseCase<Unit, ListObstacleTypes.Result>(Access.Requires(Permission.SITE_READ)) {
    data class Result(
        val waysToDraw: Map<ObstacleKind, List<WayToDraw>>,
        val setbacks: SetbackRules,
    )

    override fun execute(
        actor: Actor,
        command: Unit,
    ): Result =
        Result(
            ObstacleKind.entries.associateWith { it.waysToDraw },
            ports.transactions.read { stores.setbackRules() },
        )
}

/** Says why a shape, as drawn so far, cannot be used for a type; null when it can. It changes nothing. */
class CheckDrawnShape : UseCase<CheckDrawnShape.Query, DrawnShapeProblem?>(Access.Requires(Permission.SITE_MANAGE)) {
    data class Query(
        val kind: ObstacleKind,
        val shape: Shape,
    )

    override fun execute(
        actor: Actor,
        command: Query,
    ): DrawnShapeProblem? = command.kind.problemOf(command.shape)
}
