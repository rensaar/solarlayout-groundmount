package com.rensaar.solarlayout.project.adapter.persistence

import com.rensaar.solarlayout.persistence.Stamp
import jakarta.persistence.Column
import jakarta.persistence.Embeddable
import jakarta.persistence.Embedded
import jakarta.persistence.Entity
import jakarta.persistence.Id
import jakarta.persistence.Table
import jakarta.persistence.Version
import org.hibernate.annotations.TenantId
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
)

/** The columns of what a person can change about a project. */
@Embeddable
class ProjectDetailsColumns(
    var name: String,
    var description: String?,
    var notes: String?,
    var offtaker: String?,
    @Column(name = "contracted_capacity_ac_w") var contractedCapacityAcWatts: Double?,
)
