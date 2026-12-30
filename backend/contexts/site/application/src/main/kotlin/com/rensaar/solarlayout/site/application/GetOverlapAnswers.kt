package com.rensaar.solarlayout.site.application

import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.NotFound
import com.rensaar.solarlayout.site.domain.OverlapAnswers
import com.rensaar.solarlayout.site.domain.SiteImportId
import com.rensaar.solarlayout.site.domain.overlapAnswers

/** Each possible answer for 2 plots of a draft that overlap, with what they become (Q122). */
class GetOverlapAnswers(
    gate: ProjectGate,
    private val stores: SiteStores,
    private val ports: CommonPorts,
) : SiteOperation<GetOverlapAnswers.Query, GetOverlapAnswers.Result>(gate, Effect.READS, { Subject.OfImport(it.id) }) {
    data class Query(
        val id: SiteImportId,
        val place: Int,
        val other: Int,
    )

    /** The answers, and the [version] of the draft that they are of. */
    data class Result(
        val version: Long,
        val answers: OverlapAnswers,
    )

    override fun run(
        actor: Actor,
        command: Query,
    ): Result {
        val (draft, startedFrom) =
            ports.transactions.read {
                // Read before the draft: a query after it costs far more (ReviewBasis).
                val overview = stores.imports.overview(command.id) ?: throw NotFound("site import ${command.id}")
                val startedFrom = stores.startOf(overview)
                val draft = stores.imports.find(command.id) ?: throw NotFound("site import ${command.id}")
                draft to startedFrom
            }
        // Many plots can take a second, so it holds no transaction.
        return Result(draft.version, draft.overlapAnswers(command.place, command.other, startedFrom))
    }
}
