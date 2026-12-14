package com.rensaar.solarlayout.application

import com.rensaar.solarlayout.sharedkernel.IdGenerator
import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.UserId
import com.rensaar.solarlayout.sharedkernel.UtcClock
import java.time.Instant
import java.util.UUID

/**
 * Database transactions. A use case opens 1 for each unit of work; the event
 * log writes inside it, so a change and its events commit together.
 */
interface Transactions {
    fun <T> write(block: () -> T): T

    fun <T> read(block: () -> T): T
}

/**
 * The tenant whose data a block of work sees and writes. Each request runs as
 * its caller's tenant; this is for the moments before that tenant is known,
 * such as provisioning a new member (ADR 028). Call it outside a transaction.
 */
interface TenantScope {
    fun <T> runAs(
        tenantId: TenantId,
        block: () -> T,
    ): T
}

/**
 * A write broke a uniqueness rule, such as a second record for the same
 * identity provider ID. Raised by [Transactions.write] when it commits, so a
 * use case can read the record a concurrent request created first.
 */
class DuplicateKey(
    cause: Throwable,
) : RuntimeException("A unique key already exists", cause)

/**
 * A change was made from a version that is no longer current: someone else
 * changed the record first. The API answers 412 (ADR 031).
 */
class StaleVersion(
    what: String,
    cause: Throwable? = null,
) : RuntimeException("Stale version: $what", cause)

/**
 * Something that happened, recorded in the audit log and the outbox in the
 * transaction of the change (architecture, "Audit and events").
 *
 * [action] is a stable name such as `tenant.provisioned`; [details] are
 * plain facts about the event, never personal data beyond IDs.
 */
data class RecordedEvent(
    val action: String,
    val tenantId: TenantId?,
    val actorId: UserId?,
    val target: EventTarget,
    val occurredAt: Instant,
    val details: Map<String, String> = emptyMap(),
)

/** What an event happened to: a kind of thing, such as `tenant`, and its ID. */
data class EventTarget(
    val type: String,
    val id: String,
)

/** Records events. Must run inside [Transactions.write]. */
fun interface EventLog {
    fun record(event: RecordedEvent)
}

/** The ports most use cases share: transactions, the event log, the clock and new IDs. */
class CommonPorts(
    val transactions: Transactions,
    val events: EventLog,
    val clock: UtcClock,
    val ids: IdGenerator,
)

/**
 * A request for 1 page of a list, newest first (ADR 031): at most [limit]
 * rows, after the row with ID [after], or from the start.
 */
data class PageRequest(
    val after: UUID?,
    val limit: Int,
) {
    init {
        require(limit in 1..MAX_LIMIT) { "A page holds 1 to $MAX_LIMIT rows, not $limit" }
    }

    companion object {
        const val DEFAULT_LIMIT = 50
        const val MAX_LIMIT = 200
    }
}

/** 1 page of a list. [hasMore] is true when rows follow the last of [items]. */
data class Page<T>(
    val items: List<T>,
    val hasMore: Boolean,
) {
    companion object {
        /** The page from [rows] read with 1 row more than [limit]: the extra row only says that more follow. */
        fun <T> of(
            rows: List<T>,
            limit: Int,
        ) = Page(rows.take(limit), rows.size > limit)
    }
}
