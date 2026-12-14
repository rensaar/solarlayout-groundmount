package com.rensaar.solarlayout.sharedkernel

import io.kotest.matchers.comparables.shouldBeGreaterThan
import io.kotest.matchers.shouldBe
import io.kotest.property.Arb
import io.kotest.property.arbitrary.long
import io.kotest.property.checkAll
import kotlinx.coroutines.runBlocking
import org.junit.jupiter.api.Test
import java.time.Instant

class UuidV7GeneratorTest {
    private val millis = Arb.long(0L, 0xFFFF_FFFF_FFFFL - 1)

    @Test
    fun `a new ID is a version 7 UUID that carries the time in milliseconds`() {
        runBlocking {
            checkAll(millis) { now ->
                val uuid = UuidV7Generator({ Instant.ofEpochMilli(now) }).next()

                uuid.version() shouldBe 7
                uuid.variant() shouldBe 2
                uuid.mostSignificantBits ushr 16 shouldBe now
            }
        }
    }

    @Test
    fun `an ID from a later millisecond sorts after an earlier one, also as a TypeID`() {
        runBlocking {
            checkAll(millis) { now ->
                val earlier = TenantId.next(UuidV7Generator({ Instant.ofEpochMilli(now) }))
                val later = TenantId.next(UuidV7Generator({ Instant.ofEpochMilli(now + 1) }))

                later.toString() shouldBeGreaterThan earlier.toString()
            }
        }
    }
}
