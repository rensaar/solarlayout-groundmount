package com.rensaar.solarlayout.equipmentcatalog.adapter.persistence

import com.rensaar.solarlayout.application.Page
import com.rensaar.solarlayout.application.PageRequest
import com.rensaar.solarlayout.application.StaleVersion
import com.rensaar.solarlayout.equipmentcatalog.application.Catalog
import com.rensaar.solarlayout.equipmentcatalog.application.EquipmentRepository
import com.rensaar.solarlayout.equipmentcatalog.application.InverterRepository
import com.rensaar.solarlayout.equipmentcatalog.application.PvModuleRepository
import com.rensaar.solarlayout.equipmentcatalog.domain.EquipmentItem
import com.rensaar.solarlayout.equipmentcatalog.domain.InverterId
import com.rensaar.solarlayout.equipmentcatalog.domain.InverterSpec
import com.rensaar.solarlayout.equipmentcatalog.domain.Owner
import com.rensaar.solarlayout.equipmentcatalog.domain.PvModuleId
import com.rensaar.solarlayout.equipmentcatalog.domain.PvModuleSpec
import com.rensaar.solarlayout.persistence.Stamp
import com.rensaar.solarlayout.sharedkernel.TypedId
import com.rensaar.solarlayout.sharedkernel.TypedIdKind
import com.rensaar.solarlayout.sharedkernel.UserId
import org.springframework.data.domain.Limit
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.repository.NoRepositoryBean
import org.springframework.stereotype.Repository
import java.util.UUID

/** Item rows of 1 table, with the queries of a page of items in use, newest first. */
@NoRepositoryBean
interface ItemRows<E : Any> : JpaRepository<E, UUID> {
    fun findByArchivedAtIsNullOrderByIdDesc(limit: Limit): List<E>

    fun findByArchivedAtIsNullAndIdLessThanOrderByIdDesc(
        id: UUID,
        limit: Limit,
    ): List<E>
}

interface GlobalPvModuleRows : ItemRows<GlobalPvModuleEntity>

interface PvModuleRows : ItemRows<PvModuleEntity>

interface GlobalInverterRows : ItemRows<GlobalInverterEntity>

interface InverterRows : ItemRows<InverterEntity>

/**
 * Items of 1 kind in their 2 tables: the global catalog's, and the current
 * tenant's, which Hibernate filters by `@TenantId`.
 */
abstract class JpaEquipmentRepository<I : TypedId, S, G : ItemRow<S>, T : ItemRow<S>>(
    private val ids: TypedIdKind<I>,
    private val global: ItemRows<G>,
    private val tenant: ItemRows<T>,
) : EquipmentRepository<I, S> {
    /** A new global row for [item], without revisions. */
    protected abstract fun globalRow(
        item: EquipmentItem<I, S>,
        stamp: Stamp,
    ): G

    /** A new row of [owner]'s for [item], without revisions. */
    protected abstract fun tenantRow(
        item: EquipmentItem<I, S>,
        owner: Owner.Tenant,
        stamp: Stamp,
    ): T

    override fun find(id: I): EquipmentItem<I, S>? =
        (tenant.findById(id.uuid).orElse(null) ?: global.findById(id.uuid).orElse(null))?.toDomain()

    override fun page(
        catalog: Catalog,
        request: PageRequest,
    ): Page<EquipmentItem<I, S>> {
        val rows: ItemRows<out ItemRow<S>> = if (catalog == Catalog.GLOBAL) global else tenant
        // 1 row more than the page: it only says whether more follow.
        val limit = Limit.of(request.limit + 1)
        val found =
            request.after?.let { rows.findByArchivedAtIsNullAndIdLessThanOrderByIdDesc(it, limit) }
                ?: rows.findByArchivedAtIsNullOrderByIdDesc(limit)
        return Page.of(found.map { it.toDomain() }, request.limit)
    }

    override fun add(
        item: EquipmentItem<I, S>,
        by: UserId,
    ) {
        val stamp = Stamp.created(item.createdAt, by).apply { updatedAt = item.updatedAt }
        when (val owner = item.owner) {
            Owner.Global -> global.save(globalRow(item, stamp).withRevisionsOf(item, by))
            is Owner.Tenant -> tenant.save(tenantRow(item, owner, stamp).withRevisionsOf(item, by))
        }
    }

    override fun replace(
        item: EquipmentItem<I, S>,
        by: UserId,
    ): EquipmentItem<I, S> =
        when (item.owner) {
            Owner.Global -> update(global, item, by)
            is Owner.Tenant -> update(tenant, item, by)
        }

    private fun <R : ItemRow<S>> update(
        rows: ItemRows<R>,
        item: EquipmentItem<I, S>,
        by: UserId,
    ): EquipmentItem<I, S> {
        val row = rows.findById(item.id.uuid).orElseThrow { StaleVersion("${item.id} is gone") }
        if (row.version != item.version) throw StaleVersion("${item.id} is at ${row.version}")
        item.revisions.drop(row.revisionRows.size).forEach { row.addRevision(it, by) }
        row.archivedAt = item.archivedAt
        row.stamp.updatedAt = item.updatedAt
        row.stamp.updatedBy = by.uuid
        return rows.saveAndFlush(row).toDomain()
    }

    private fun <R : ItemRow<S>> R.withRevisionsOf(
        item: EquipmentItem<I, S>,
        by: UserId,
    ): R = apply { item.revisions.forEach { addRevision(it, by) } }

    private fun ItemRow<S>.toDomain() =
        EquipmentItem(
            id = ids.of(id),
            owner = owner,
            copiedFrom = copiedFromId?.let(ids::of),
            revisions = revisionRows.map { it.toDomain() },
            archivedAt = archivedAt,
            version = checkNotNull(version) { "A stored item has no version" },
            createdAt = stamp.createdAt,
            updatedAt = stamp.updatedAt,
        )
}

@Repository
class JpaPvModuleRepository(
    global: GlobalPvModuleRows,
    tenant: PvModuleRows,
) : JpaEquipmentRepository<PvModuleId, PvModuleSpec, GlobalPvModuleEntity, PvModuleEntity>(PvModuleId, global, tenant),
    PvModuleRepository {
    override fun globalRow(
        item: EquipmentItem<PvModuleId, PvModuleSpec>,
        stamp: Stamp,
    ) = GlobalPvModuleEntity(item.id.uuid, item.archivedAt, null, stamp)

    override fun tenantRow(
        item: EquipmentItem<PvModuleId, PvModuleSpec>,
        owner: Owner.Tenant,
        stamp: Stamp,
    ) = PvModuleEntity(item.id.uuid, owner.tenantId.uuid, item.copiedFrom?.uuid, item.archivedAt, null, stamp)
}

@Repository
class JpaInverterRepository(
    global: GlobalInverterRows,
    tenant: InverterRows,
) : JpaEquipmentRepository<InverterId, InverterSpec, GlobalInverterEntity, InverterEntity>(InverterId, global, tenant),
    InverterRepository {
    override fun globalRow(
        item: EquipmentItem<InverterId, InverterSpec>,
        stamp: Stamp,
    ) = GlobalInverterEntity(item.id.uuid, item.archivedAt, null, stamp)

    override fun tenantRow(
        item: EquipmentItem<InverterId, InverterSpec>,
        owner: Owner.Tenant,
        stamp: Stamp,
    ) = InverterEntity(item.id.uuid, owner.tenantId.uuid, item.copiedFrom?.uuid, item.archivedAt, null, stamp)
}
