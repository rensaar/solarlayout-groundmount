package com.rensaar.solarlayout.equipmentcatalog.adapter.persistence

import com.rensaar.solarlayout.equipmentcatalog.domain.InverterSpec
import com.rensaar.solarlayout.equipmentcatalog.domain.Owner
import com.rensaar.solarlayout.equipmentcatalog.domain.PvModuleSpec
import com.rensaar.solarlayout.equipmentcatalog.domain.SpecRevision
import com.rensaar.solarlayout.persistence.Stamp
import com.rensaar.solarlayout.sharedkernel.UserId
import jakarta.persistence.CascadeType
import jakarta.persistence.Column
import jakarta.persistence.Embedded
import jakarta.persistence.Entity
import jakarta.persistence.IdClass
import jakarta.persistence.JoinColumn
import jakarta.persistence.OneToMany
import jakarta.persistence.OrderBy
import jakarta.persistence.Table
import org.hibernate.annotations.BatchSize
import org.hibernate.annotations.TenantId
import java.time.Instant
import java.util.UUID

// The 8 tables of the catalog (ADR 032): for each kind, the global items and
// their revisions, then a tenant's items and their revisions. A list of
// items reads its revisions in batches rather than 1 query an item.

private const val REVISION_BATCH = 50

/** A PV module of the global catalog, which platform staff keep. */
@Entity
@Table(name = "global_pv_module")
class GlobalPvModuleEntity(
    id: UUID,
    archivedAt: Instant?,
    version: Long?,
    stamp: Stamp,
) : ItemRow<PvModuleSpec>(id, archivedAt, version, stamp) {
    @OneToMany(cascade = [CascadeType.ALL])
    @JoinColumn(name = "item_id", insertable = false, updatable = false)
    @OrderBy("number")
    @BatchSize(size = REVISION_BATCH)
    var revisions: MutableList<GlobalPvModuleRevisionEntity> = mutableListOf()

    override val owner: Owner get() = Owner.Global

    override val revisionRows get() = revisions

    override fun addRevision(
        revision: SpecRevision<PvModuleSpec>,
        by: UserId,
    ) {
        revisions +=
            GlobalPvModuleRevisionEntity(id, revision.number, PvModuleSpecColumns.of(revision.spec)).also {
                it.stamp(revision, by)
            }
    }
}

/** A revision of a global PV module. */
@Entity
@Table(name = "global_pv_module_revision")
@IdClass(RevisionKey::class)
class GlobalPvModuleRevisionEntity(
    itemId: UUID,
    number: Int,
    @Embedded var spec: PvModuleSpecColumns,
) : RevisionRow<PvModuleSpec>(itemId, number) {
    override fun spec() = spec.toDomain()
}

/** A PV module of 1 tenant: its own, or a copy of a global one. */
@Entity
@Table(name = "pv_module")
class PvModuleEntity(
    id: UUID,
    @TenantId @Column(name = "tenant_id") var tenantId: UUID,
    @Column(name = "copied_from") var copiedFrom: UUID?,
    archivedAt: Instant?,
    version: Long?,
    stamp: Stamp,
) : ItemRow<PvModuleSpec>(id, archivedAt, version, stamp) {
    @OneToMany(cascade = [CascadeType.ALL])
    @JoinColumn(name = "item_id", insertable = false, updatable = false)
    @OrderBy("number")
    @BatchSize(size = REVISION_BATCH)
    var revisions: MutableList<PvModuleRevisionEntity> = mutableListOf()

    override val owner: Owner get() = tenantOwner(tenantId)

    override val copiedFromId get() = copiedFrom

    override val revisionRows get() = revisions

    override fun addRevision(
        revision: SpecRevision<PvModuleSpec>,
        by: UserId,
    ) {
        revisions +=
            PvModuleRevisionEntity(id, tenantId, revision.number, PvModuleSpecColumns.of(revision.spec)).also {
                it.stamp(revision, by)
            }
    }
}

/** A revision of a tenant's PV module. */
@Entity
@Table(name = "pv_module_revision")
@IdClass(RevisionKey::class)
class PvModuleRevisionEntity(
    itemId: UUID,
    @TenantId @Column(name = "tenant_id") var tenantId: UUID,
    number: Int,
    @Embedded var spec: PvModuleSpecColumns,
) : RevisionRow<PvModuleSpec>(itemId, number) {
    override fun spec() = spec.toDomain()
}

/** An inverter of the global catalog, which platform staff keep. */
@Entity
@Table(name = "global_inverter")
class GlobalInverterEntity(
    id: UUID,
    archivedAt: Instant?,
    version: Long?,
    stamp: Stamp,
) : ItemRow<InverterSpec>(id, archivedAt, version, stamp) {
    @OneToMany(cascade = [CascadeType.ALL])
    @JoinColumn(name = "item_id", insertable = false, updatable = false)
    @OrderBy("number")
    @BatchSize(size = REVISION_BATCH)
    var revisions: MutableList<GlobalInverterRevisionEntity> = mutableListOf()

    override val owner: Owner get() = Owner.Global

    override val revisionRows get() = revisions

    override fun addRevision(
        revision: SpecRevision<InverterSpec>,
        by: UserId,
    ) {
        revisions +=
            GlobalInverterRevisionEntity(id, revision.number, InverterSpecColumns.of(revision.spec)).also {
                it.stamp(revision, by)
            }
    }
}

/** A revision of a global inverter. */
@Entity
@Table(name = "global_inverter_revision")
@IdClass(RevisionKey::class)
class GlobalInverterRevisionEntity(
    itemId: UUID,
    number: Int,
    @Embedded var spec: InverterSpecColumns,
) : RevisionRow<InverterSpec>(itemId, number) {
    override fun spec() = spec.toDomain()
}

/** An inverter of 1 tenant: its own, or a copy of a global one. */
@Entity
@Table(name = "inverter")
class InverterEntity(
    id: UUID,
    @TenantId @Column(name = "tenant_id") var tenantId: UUID,
    @Column(name = "copied_from") var copiedFrom: UUID?,
    archivedAt: Instant?,
    version: Long?,
    stamp: Stamp,
) : ItemRow<InverterSpec>(id, archivedAt, version, stamp) {
    @OneToMany(cascade = [CascadeType.ALL])
    @JoinColumn(name = "item_id", insertable = false, updatable = false)
    @OrderBy("number")
    @BatchSize(size = REVISION_BATCH)
    var revisions: MutableList<InverterRevisionEntity> = mutableListOf()

    override val owner: Owner get() = tenantOwner(tenantId)

    override val copiedFromId get() = copiedFrom

    override val revisionRows get() = revisions

    override fun addRevision(
        revision: SpecRevision<InverterSpec>,
        by: UserId,
    ) {
        revisions +=
            InverterRevisionEntity(id, tenantId, revision.number, InverterSpecColumns.of(revision.spec)).also {
                it.stamp(revision, by)
            }
    }
}

/** A revision of a tenant's inverter. */
@Entity
@Table(name = "inverter_revision")
@IdClass(RevisionKey::class)
class InverterRevisionEntity(
    itemId: UUID,
    @TenantId @Column(name = "tenant_id") var tenantId: UUID,
    number: Int,
    @Embedded var spec: InverterSpecColumns,
) : RevisionRow<InverterSpec>(itemId, number) {
    override fun spec() = spec.toDomain()
}
