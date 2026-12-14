package com.rensaar.solarlayout.audit.adapter.persistence

import com.rensaar.solarlayout.application.EventLog
import com.rensaar.solarlayout.application.RecordedEvent
import com.rensaar.solarlayout.sharedkernel.IdGenerator
import jakarta.persistence.Column
import jakarta.persistence.Embeddable
import jakarta.persistence.Embedded
import jakarta.persistence.Entity
import jakarta.persistence.Id
import jakarta.persistence.Table
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import tools.jackson.databind.json.JsonMapper
import java.time.Instant
import java.util.UUID

/** 1 entry of the audit log. Global: it names its own tenant (ADR 028). Append-only. */
@Entity
@Table(name = "audit_log")
class AuditLogEntryEntity(
    @Id var id: UUID,
    var occurredAt: Instant,
    @Embedded var who: WhoColumns,
    var action: String,
    @Embedded var target: TargetColumns,
    @JdbcTypeCode(SqlTypes.JSON) var details: String,
)

/** 1 event waiting in the outbox for the relay. Global: it names its own tenant. */
@Entity
@Table(name = "outbox")
class OutboxMessageEntity(
    @Id var id: UUID,
    var occurredAt: Instant,
    var tenantId: UUID?,
    var eventType: String,
    @JdbcTypeCode(SqlTypes.JSON) var payload: String,
    var publishedAt: Instant?,
)

/**
 * Who an audit entry is about: the tenant, the user who acted and, for staff
 * viewing as a tenant (phase 8), the staff user behind them.
 */
@Embeddable
class WhoColumns(
    @Column(name = "tenant_id") var tenantId: UUID?,
    @Column(name = "actor_id") var actorId: UUID?,
    @Column(name = "impersonator_id") var impersonatorId: UUID?,
)

/** The thing an audit entry is about. */
@Embeddable
class TargetColumns(
    @Column(name = "target_type") var type: String,
    @Column(name = "target_id") var id: String,
)

interface AuditLogRows : JpaRepository<AuditLogEntryEntity, UUID>

interface OutboxRows : JpaRepository<OutboxMessageEntity, UUID>

/**
 * Writes each event to the audit log and the outbox. It joins the caller's
 * transaction and refuses to run without one, so an event never commits
 * without its change, nor a change without its event.
 */
@Component
class JpaEventLog(
    private val auditLog: AuditLogRows,
    private val outbox: OutboxRows,
    private val json: JsonMapper,
    private val ids: IdGenerator,
) : EventLog {
    @Transactional(propagation = Propagation.MANDATORY)
    override fun record(event: RecordedEvent) {
        auditLog.save(
            AuditLogEntryEntity(
                id = ids.next(),
                occurredAt = event.occurredAt,
                who = WhoColumns(event.tenantId?.uuid, event.actorId?.uuid, impersonatorId = null),
                action = event.action,
                target = TargetColumns(event.target.type, event.target.id),
                details = json.writeValueAsString(event.details),
            ),
        )
        outbox.save(
            OutboxMessageEntity(
                id = ids.next(),
                occurredAt = event.occurredAt,
                tenantId = event.tenantId?.uuid,
                eventType = event.action,
                payload = json.writeValueAsString(payload(event)),
                publishedAt = null,
            ),
        )
    }

    // IDs leave the process as TypeIDs, never as raw UUIDs.
    private fun payload(event: RecordedEvent) =
        mapOf(
            "type" to event.action,
            "tenantId" to event.tenantId?.toString(),
            "actorId" to event.actorId?.toString(),
            "target" to mapOf("type" to event.target.type, "id" to event.target.id),
            "occurredAt" to event.occurredAt.toString(),
            "details" to event.details,
        )
}
