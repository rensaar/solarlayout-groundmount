package com.rensaar.solarlayout.application.fakes

import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.EventLog
import com.rensaar.solarlayout.application.RecordedEvent
import com.rensaar.solarlayout.application.Transactions
import com.rensaar.solarlayout.sharedkernel.IdGenerator
import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.TenantRole
import com.rensaar.solarlayout.sharedkernel.UserId
import com.rensaar.solarlayout.sharedkernel.UtcClock
import com.rensaar.solarlayout.sharedkernel.UuidV7Generator
import java.time.Instant

/*
 * The in-memory ports of an application test, which runs without Spring.
 * A context's tests add fakes of their own repositories.
 */

val NOW: Instant = Instant.parse("2026-12-14T09:30:00Z")
val clock = UtcClock { NOW }
val ids: IdGenerator = UuidV7Generator(clock)

/** Runs each block at once; counts writes so tests can see what was written. */
class FakeTransactions : Transactions {
    var writes = 0

    override fun <T> write(block: () -> T): T = block().also { writes++ }

    override fun <T> read(block: () -> T): T = block()
}

class FakeEventLog : EventLog {
    val recorded = mutableListOf<RecordedEvent>()

    override fun record(event: RecordedEvent) {
        recorded += event
    }
}

/** A clock that moves 1 second on each reading, from [NOW]: IDs it times sort in the order they were made. */
fun tickingClock(): UtcClock {
    var next = NOW
    return UtcClock { next.also { next = it.plusSeconds(1) } }
}

/** The common ports over fakes, by default with the fixed [clock]. */
class FakePorts(
    clock: UtcClock = com.rensaar.solarlayout.application.fakes.clock,
    val transactions: FakeTransactions = FakeTransactions(),
    val events: FakeEventLog = FakeEventLog(),
) {
    val common = CommonPorts(transactions, events, clock, UuidV7Generator(clock))
}

fun actor(
    role: TenantRole = TenantRole.ADMIN,
    permissions: Set<Permission> = emptySet(),
    staff: Boolean = false,
    tenantId: TenantId = TenantId.next(ids),
    userId: UserId = UserId.next(ids),
) = Actor(tenantId, userId, role, permissions, staff)
