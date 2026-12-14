package com.rensaar.solarlayout.sharedkernel

import java.security.SecureRandom
import java.time.Instant
import java.time.temporal.ChronoUnit
import java.util.UUID
import kotlin.random.Random
import kotlin.random.asKotlinRandom

/**
 * The current time in UTC, as a port so that tests can fix it. Instants are
 * truncated to microseconds, the precision of Postgres `timestamptz`, so an
 * instant read back from the database equals the one written.
 */
fun interface UtcClock {
    fun now(): Instant

    companion object {
        /** The system clock. */
        val system = UtcClock { Instant.now().truncatedTo(ChronoUnit.MICROS) }
    }
}

/** A source of new UUIDs, as a port so that tests can fix them. */
fun interface IdGenerator {
    fun next(): UUID
}

/**
 * UUIDv7 (RFC 9562): 48 bits of Unix time in milliseconds, then random bits.
 * IDs from different milliseconds sort by time; IDs within 1 millisecond are
 * in random order, which nothing in the platform relies on.
 */
class UuidV7Generator(
    private val clock: UtcClock = UtcClock.system,
    private val random: Random = SecureRandom().asKotlinRandom(),
) : IdGenerator {
    override fun next(): UUID {
        val millis = clock.now().toEpochMilli()
        require(millis in 0..MAX_TIMESTAMP) { "Time outside the UUIDv7 range: $millis ms" }
        val high = (millis shl TIMESTAMP_SHIFT) or VERSION_7 or random.nextLong(RAND_A_BOUND)
        val low = (random.nextLong() and RAND_B_MASK) or VARIANT_RFC_9562
        return UUID(high, low)
    }

    private companion object {
        const val MAX_TIMESTAMP = 0xFFFF_FFFF_FFFFL
        const val TIMESTAMP_SHIFT = 16
        const val VERSION_7 = 0x7000L
        const val RAND_A_BOUND = 0x1000L
        const val RAND_B_MASK = 0x3FFF_FFFF_FFFF_FFFFL
        const val VARIANT_RFC_9562 = Long.MIN_VALUE
    }
}
