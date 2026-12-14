package com.rensaar.solarlayout.equipmentcatalog.application

import com.rensaar.solarlayout.application.Page
import com.rensaar.solarlayout.application.PageRequest
import com.rensaar.solarlayout.equipmentcatalog.domain.EquipmentItem
import com.rensaar.solarlayout.equipmentcatalog.domain.InverterId
import com.rensaar.solarlayout.equipmentcatalog.domain.InverterSpec
import com.rensaar.solarlayout.equipmentcatalog.domain.PvModuleId
import com.rensaar.solarlayout.equipmentcatalog.domain.PvModuleSpec
import com.rensaar.solarlayout.sharedkernel.TypedId
import com.rensaar.solarlayout.sharedkernel.UserId

/**
 * Items of 1 kind: the global catalog's and those of the tenant in scope
 * (`@TenantId`), each with its revisions.
 */
interface EquipmentRepository<I : TypedId, S> {
    /** Item [id], global or the current tenant's, archived or not. */
    fun find(id: I): EquipmentItem<I, S>?

    /** 1 page of [catalog]'s items in use, newest first. Archived items are left out. */
    fun page(
        catalog: Catalog,
        request: PageRequest,
    ): Page<EquipmentItem<I, S>>

    /** Stores a new item, with its revisions, [by] a user. */
    fun add(
        item: EquipmentItem<I, S>,
        by: UserId,
    )

    /**
     * Stores [item]'s new revisions and archive time [by] a user and returns
     * it at its next version. Fails with
     * [com.rensaar.solarlayout.application.StaleVersion] when the stored item
     * is no longer at [EquipmentItem.version].
     */
    fun replace(
        item: EquipmentItem<I, S>,
        by: UserId,
    ): EquipmentItem<I, S>
}

/** The PV modules. A named port, so each kind's repository is its own bean. */
interface PvModuleRepository : EquipmentRepository<PvModuleId, PvModuleSpec>

/** The inverters. */
interface InverterRepository : EquipmentRepository<InverterId, InverterSpec>
