package com.rensaar.solarlayout.persistence

import com.rensaar.solarlayout.application.IdempotencyClaim
import com.rensaar.solarlayout.application.IdempotencyStore
import com.rensaar.solarlayout.application.StoredResponse
import com.rensaar.solarlayout.sharedkernel.IdGenerator
import com.rensaar.solarlayout.sharedkernel.UserId
import jakarta.persistence.Column
import jakarta.persistence.Embeddable
import jakarta.persistence.Embedded
import jakarta.persistence.Entity
import jakarta.persistence.Id
import jakarta.persistence.Table
import org.hibernate.annotations.TenantId
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.stereotype.Repository
import java.time.Instant
import java.util.UUID

/** A user's Idempotency-Key and the first response to its request, owned by their tenant. */
@Entity
@Table(name = "idempotency_record")
class IdempotencyRecordEntity(
    @Id var id: UUID,
    @Column(name = "idempotency_key") var key: String,
    var fingerprint: String,
    @Column(name = "expires_at") var expiresAt: Instant,
    /** Null while the request is still running. */
    @Embedded var response: KeptResponse?,
    @Embedded var stamp: Stamp,
) {
    // Hibernate sets the tenant in scope on insert.
    @TenantId
    @Column(name = "tenant_id")
    var tenantId: UUID? = null
}

/** The columns of a kept response. */
@Embeddable
class KeptResponse(
    var status: Int,
    @Column(name = "content_type") var contentType: String?,
    var location: String?,
    var etag: String?,
    var body: String,
)

interface IdempotencyRecordRows : JpaRepository<IdempotencyRecordEntity, UUID> {
    fun findByKeyAndStampCreatedBy(
        key: String,
        createdBy: UUID,
    ): IdempotencyRecordEntity?
}

@Repository
class JpaIdempotencyStore(
    private val rows: IdempotencyRecordRows,
    private val ids: IdGenerator,
) : IdempotencyStore {
    override fun claim(
        key: String,
        fingerprint: String,
        by: UserId,
        at: Instant,
    ): IdempotencyClaim {
        val existing = rows.findByKeyAndStampCreatedBy(key, by.uuid)
        if (existing != null && existing.expiresAt.isAfter(at)) return existing.claimFor(fingerprint)
        existing?.let {
            rows.delete(it)
            rows.flush()
        }
        rows.saveAndFlush(
            IdempotencyRecordEntity(
                id = ids.next(),
                key = key,
                fingerprint = fingerprint,
                expiresAt = at.plus(IdempotencyStore.TTL),
                response = null,
                stamp = Stamp.created(at, by),
            ),
        )
        return IdempotencyClaim.Claimed
    }

    override fun complete(
        key: String,
        by: UserId,
        response: StoredResponse,
    ) {
        val record =
            checkNotNull(
                rows.findByKeyAndStampCreatedBy(key, by.uuid),
            ) { "No claim on the Idempotency-Key being completed" }
        record.response =
            KeptResponse(response.status, response.contentType, response.location, response.etag, response.body)
    }

    override fun release(
        key: String,
        by: UserId,
    ) {
        rows.findByKeyAndStampCreatedBy(key, by.uuid)?.let(rows::delete)
    }

    private fun IdempotencyRecordEntity.claimFor(fingerprint: String): IdempotencyClaim {
        val kept = response
        return when {
            this.fingerprint != fingerprint -> {
                IdempotencyClaim.Reused
            }

            kept == null -> {
                IdempotencyClaim.InUse
            }

            else -> {
                IdempotencyClaim.Replay(
                    StoredResponse(kept.status, kept.contentType, kept.location, kept.etag, kept.body),
                )
            }
        }
    }
}
