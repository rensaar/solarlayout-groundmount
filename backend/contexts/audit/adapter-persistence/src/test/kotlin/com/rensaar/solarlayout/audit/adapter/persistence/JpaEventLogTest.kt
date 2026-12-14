package com.rensaar.solarlayout.audit.adapter.persistence

import com.rensaar.solarlayout.application.EventTarget
import com.rensaar.solarlayout.application.RecordedEvent
import com.rensaar.solarlayout.persistence.SpringTransactions
import com.rensaar.solarlayout.sharedkernel.IdGenerator
import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.UserId
import com.rensaar.solarlayout.testing.AdapterDatabase
import com.rensaar.solarlayout.testing.PostgisTestDatabase
import io.kotest.assertions.throwables.shouldThrowAny
import io.kotest.matchers.nulls.shouldBeNull
import io.kotest.matchers.shouldBe
import io.kotest.matchers.string.shouldContain
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.autoconfigure.ImportAutoConfiguration
import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest
import org.springframework.boot.jackson.autoconfigure.JacksonAutoConfiguration
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase
import org.springframework.context.annotation.Import
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import java.time.Instant

@DataJpaTest(properties = ["spring.flyway.schemas=audit", "spring.datasource.hikari.schema=audit"])
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Transactional(propagation = Propagation.NOT_SUPPORTED)
@ImportAutoConfiguration(JacksonAutoConfiguration::class)
@Import(PostgisTestDatabase::class, AdapterDatabase::class, SpringTransactions::class, JpaEventLog::class)
class JpaEventLogTest {
    @Autowired private lateinit var events: JpaEventLog

    @Autowired private lateinit var transactions: SpringTransactions

    @Autowired private lateinit var auditLog: AuditLogRows

    @Autowired private lateinit var outbox: OutboxRows

    @Autowired private lateinit var ids: IdGenerator

    @Test
    fun `an event is written to the audit log and the outbox in the caller's transaction`() {
        val event = event()

        transactions.write { events.record(event) }

        val entry = auditLog.findAll().single { it.who.tenantId == event.tenantId?.uuid }
        entry.action shouldBe "tenant.provisioned"
        entry.who.actorId shouldBe event.actorId?.uuid
        entry.target.id shouldBe event.target.id
        entry.details shouldContain "\"role\""
        val message = outbox.findAll().single { it.tenantId == event.tenantId?.uuid }
        message.eventType shouldBe "tenant.provisioned"
        message.publishedAt.shouldBeNull()
        message.payload shouldContain event.tenantId.toString()
    }

    @Test
    fun `an event is never recorded outside a transaction`() {
        shouldThrowAny { events.record(event()) }
    }

    @Test
    fun `when the change rolls back, its event rolls back with it`() {
        val event = event()

        shouldThrowAny {
            transactions.write {
                events.record(event)
                error("The change failed")
            }
        }

        auditLog.findAll().none { it.who.tenantId == event.tenantId?.uuid } shouldBe true
        outbox.findAll().none { it.tenantId == event.tenantId?.uuid } shouldBe true
    }

    @Test
    fun `the database refuses to change an audit entry`() {
        val event = event()
        transactions.write { events.record(event) }

        shouldThrowAny {
            transactions.write {
                auditLog.findAll().single { it.who.tenantId == event.tenantId?.uuid }.action = "tenant.forged"
            }
        }
        shouldThrowAny { transactions.write { auditLog.deleteAll() } }
    }

    private fun event() =
        RecordedEvent(
            action = "tenant.provisioned",
            tenantId = TenantId.next(ids),
            actorId = UserId.next(ids),
            target = EventTarget("tenant", "ten_01kc7v2m3n4p5q6r7s8t9v0w1y"),
            occurredAt = Instant.parse("2026-12-14T09:30:00Z"),
            details = mapOf("role" to "admin"),
        )

    @SpringBootApplication
    class TestApplication
}
