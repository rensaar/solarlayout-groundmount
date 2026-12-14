package com.rensaar.solarlayout.application

import com.rensaar.solarlayout.sharedkernel.IdGenerator
import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.UserId
import com.rensaar.solarlayout.sharedkernel.UtcClock
import java.time.Instant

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
