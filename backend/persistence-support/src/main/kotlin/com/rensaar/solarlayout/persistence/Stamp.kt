package com.rensaar.solarlayout.persistence

import com.rensaar.solarlayout.sharedkernel.UserId
import jakarta.persistence.Column
import jakarta.persistence.Embeddable
import java.time.Instant
import java.util.UUID

/**
 * Who created a row and who last changed it, and when: the columns
 * `created_at`, `created_by`, `updated_at` and `updated_by` that every table
 * carries (architecture, "Authorization").
 */
@Embeddable
class Stamp(
    @Column(name = "created_at") var createdAt: Instant,
    @Column(name = "created_by") var createdBy: UUID,
    @Column(name = "updated_at") var updatedAt: Instant,
    @Column(name = "updated_by") var updatedBy: UUID,
) {
    companion object {
        /** The stamp of a row [by] creates [at] a time. */
        fun created(
            at: Instant,
            by: UserId,
        ) = Stamp(at, by.uuid, at, by.uuid)
    }
}
