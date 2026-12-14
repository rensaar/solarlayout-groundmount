package com.rensaar.solarlayout.equipmentcatalog.application

import com.rensaar.solarlayout.application.Access
import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.StoragePrefix
import com.rensaar.solarlayout.equipmentcatalog.domain.InverterId
import com.rensaar.solarlayout.equipmentcatalog.domain.InverterSpec
import com.rensaar.solarlayout.equipmentcatalog.domain.Owner
import com.rensaar.solarlayout.equipmentcatalog.domain.PvModuleId
import com.rensaar.solarlayout.equipmentcatalog.domain.PvModuleSpec
import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.sharedkernel.TypedId
import com.rensaar.solarlayout.sharedkernel.TypedIdKind

/**
 * A catalog a use case writes to: the tenant's own, written by members with
 * equipment:manage, or the global one, written by platform staff (ADR 032).
 */
enum class Catalog {
    TENANT,
    GLOBAL,
    ;

    /** What an actor needs to write to this catalog. */
    val writeAccess: Access
        get() = if (this == GLOBAL) Access.Staff else Access.Requires(Permission.EQUIPMENT_MANAGE)

    /** Where the actor's uploads for this catalog go (ADR 033). */
    fun prefix(actor: Actor): StoragePrefix =
        if (this == GLOBAL) StoragePrefix.Global else StoragePrefix.Tenant(actor.tenantId)

    /** Who owns what the actor adds to this catalog. */
    fun owner(actor: Actor): Owner = if (this == GLOBAL) Owner.Global else Owner.Tenant(actor.tenantId)
}

/**
 * A kind of equipment: its name in events, its IDs, and how its spec is read
 * from a file. The use cases are the same for each kind.
 */
class EquipmentKind<I : TypedId, S>(
    val name: String,
    val ids: TypedIdKind<I>,
    val read: (SpecFileReader, ByteArray) -> S,
) {
    companion object {
        val PV_MODULE = EquipmentKind<PvModuleId, PvModuleSpec>("pv-module", PvModuleId) { r, b -> r.pvModule(b) }
        val INVERTER = EquipmentKind<InverterId, InverterSpec>("inverter", InverterId) { r, b -> r.inverter(b) }
    }
}
