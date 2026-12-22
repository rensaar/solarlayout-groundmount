package com.rensaar.solarlayout.project.adapter.persistence

import com.rensaar.solarlayout.persistence.Stamp
import com.rensaar.solarlayout.project.domain.ContractKind
import jakarta.persistence.Column
import jakarta.persistence.Embeddable
import jakarta.persistence.Embedded
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Id
import jakarta.persistence.Table
import jakarta.persistence.Version
import org.hibernate.annotations.TenantId
import java.time.Instant
import java.util.UUID

/**
 * A project, owned by its tenant. Hibernate filters every query by the
 * current tenant, and raises the version on each update, failing it when
 * another transaction raised it first.
 */
@Entity
@Table(name = "project")
class ProjectEntity(
    @Id var id: UUID,
    @TenantId @Column(name = "tenant_id") var tenantId: UUID,
    @Embedded var details: ProjectDetailsColumns,
    // Null until the first insert, so Spring Data persists a new project
    // instead of merging it; Hibernate then starts it at 0.
    @Version var version: Long?,
    @Embedded var stamp: Stamp,
) {
    @Embedded var contract: ContractColumns? = null

    @Embedded var state: StateColumns = StateColumns(StateName.ACTIVE, null)
}

/** The columns of a project's details. */
@Embeddable
class ProjectDetailsColumns(
    var name: String,
    var description: String?,
    var notes: String?,
)

/** The columns of a project's contract, all null without one. */
@Embeddable
class ContractColumns(
    @Enumerated(EnumType.STRING) @Column(name = "contract_kind") var kind: ContractKind?,
    @Column(name = "contracted_capacity_ac_w") var capacityAcWatts: Double?,
)

/** The columns of a project's state, and since when for each but the active one. */
@Embeddable
class StateColumns(
    @Enumerated(EnumType.STRING) @Column(name = "state") var name: StateName,
    @Column(name = "state_since") var since: Instant?,
)

enum class StateName {
    ACTIVE,
    ARCHIVED,
    DELETED,
}
