package com.rensaar.solarlayout.equipmentcatalog.application

import com.rensaar.solarlayout.application.Access
import com.rensaar.solarlayout.application.AccessDenied
import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.EventTarget
import com.rensaar.solarlayout.application.NotFound
import com.rensaar.solarlayout.application.Page
import com.rensaar.solarlayout.application.PageRequest
import com.rensaar.solarlayout.application.RecordedEvent
import com.rensaar.solarlayout.application.StaleVersion
import com.rensaar.solarlayout.application.UseCase
import com.rensaar.solarlayout.equipmentcatalog.domain.EquipmentItem
import com.rensaar.solarlayout.equipmentcatalog.domain.Owner
import com.rensaar.solarlayout.equipmentcatalog.domain.SpecRevision
import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.sharedkernel.TypedId
import java.time.Instant

// The use cases of the catalog, 1 set for each kind of equipment (ADR 032).
// A use case that writes takes the catalog it writes to: the tenant's own
// for members, the global one for staff.

/** Adds an item to [catalog] from an uploaded file, which becomes its revision 1. */
class ImportItem<I : TypedId, S>(
    private val kind: EquipmentKind<I, S>,
    private val catalog: Catalog,
    private val items: EquipmentRepository<I, S>,
    private val files: EquipmentFiles,
    private val ports: CommonPorts,
) : UseCase<FileImport, EquipmentItem<I, S>>(catalog.writeAccess) {
    override fun execute(
        actor: Actor,
        command: FileImport,
    ): EquipmentItem<I, S> {
        val (spec, source) = files.read(kind, catalog, actor, command)
        return ports.transactions.write {
            val now = ports.clock.now()
            val item = EquipmentItem.create(kind.ids.next(ports.ids), catalog.owner(actor), spec, source, now)
            items.add(item, actor.userId)
            ports.events.record(event(kind, "imported", actor, item, now))
            item
        }
    }
}

/** Adds a revision to 1 of [catalog]'s items from a new file, made from the version the client last read. */
class ReviseItem<I : TypedId, S>(
    private val kind: EquipmentKind<I, S>,
    private val catalog: Catalog,
    private val items: EquipmentRepository<I, S>,
    private val files: EquipmentFiles,
    private val ports: CommonPorts,
) : UseCase<ReviseItem.Command<I>, EquipmentItem<I, S>>(catalog.writeAccess) {
    private val writable = Writable(kind, catalog, items)

    /** A new revision of item [id] from [file], made from its version [expectedVersion]. */
    data class Command<I>(
        val id: I,
        val expectedVersion: Long,
        val file: FileImport,
    )

    override fun execute(
        actor: Actor,
        command: Command<I>,
    ): EquipmentItem<I, S> {
        val (spec, source) = files.read(kind, catalog, actor, command.file)
        return ports.transactions.write {
            val current = writable.find(actor, command.id, command.expectedVersion)
            val now = ports.clock.now()
            val revised = items.replace(current.revise(spec, source, now), actor.userId)
            ports.events.record(event(kind, "revised", actor, revised, now))
            revised
        }
    }
}

/** Archives 1 of [catalog]'s items, made from the version the client last read. */
class ArchiveItem<I : TypedId, S>(
    private val kind: EquipmentKind<I, S>,
    private val catalog: Catalog,
    private val items: EquipmentRepository<I, S>,
    private val ports: CommonPorts,
) : UseCase<ArchiveItem.Command<I>, EquipmentItem<I, S>>(catalog.writeAccess) {
    private val writable = Writable(kind, catalog, items)

    /** Archive item [id], made from its version [expectedVersion]. */
    data class Command<I>(
        val id: I,
        val expectedVersion: Long,
    )

    override fun execute(
        actor: Actor,
        command: Command<I>,
    ): EquipmentItem<I, S> =
        ports.transactions.write {
            val current = writable.find(actor, command.id, command.expectedVersion)
            if (current.archived) return@write current
            val now = ports.clock.now()
            val archived = items.replace(current.archive(now), actor.userId)
            ports.events.record(event(kind, "archived", actor, archived, now))
            archived
        }
}

/** Copies a global item into the actor's tenant catalog, from the global item's latest revision. */
class CopyItem<I : TypedId, S>(
    private val kind: EquipmentKind<I, S>,
    private val items: EquipmentRepository<I, S>,
    private val ports: CommonPorts,
) : UseCase<I, EquipmentItem<I, S>>(Catalog.TENANT.writeAccess) {
    override fun execute(
        actor: Actor,
        command: I,
    ): EquipmentItem<I, S> =
        ports.transactions.write {
            val source =
                items.find(command)?.takeIf { it.owner == Owner.Global }
                    ?: throw NotFound("global ${kind.name} $command")
            val now = ports.clock.now()
            val copy = source.copyFor(actor.tenantId, kind.ids.next(ports.ids), now)
            items.add(copy, actor.userId)
            ports.events.record(event(kind, "copied", actor, copy, now))
            copy
        }
}

/** 1 item, global or the actor's tenant's, archived or not. */
class GetItem<I : TypedId, S>(
    private val kind: EquipmentKind<I, S>,
    private val items: EquipmentRepository<I, S>,
    private val ports: CommonPorts,
) : UseCase<I, EquipmentItem<I, S>>(Access.Requires(Permission.EQUIPMENT_READ)) {
    override fun execute(
        actor: Actor,
        command: I,
    ): EquipmentItem<I, S> = ports.transactions.read { items.find(command) } ?: throw NotFound("${kind.name} $command")
}

/** 1 page of a catalog's items in use, newest first. */
class ListItems<I : TypedId, S>(
    private val items: EquipmentRepository<I, S>,
    private val ports: CommonPorts,
) : UseCase<ListItems.Command, Page<EquipmentItem<I, S>>>(Access.Requires(Permission.EQUIPMENT_READ)) {
    /** [page] of [catalog]. */
    data class Command(
        val catalog: Catalog,
        val page: PageRequest,
    )

    override fun execute(
        actor: Actor,
        command: Command,
    ): Page<EquipmentItem<I, S>> = ports.transactions.read { items.page(command.catalog, command.page) }
}

/**
 * 1 revision of an item, as a design pins it (ADR 017): readable whether the
 * item is global or the actor's tenant's, archived or not.
 */
class GetRevision<I : TypedId, S>(
    private val kind: EquipmentKind<I, S>,
    private val items: EquipmentRepository<I, S>,
    private val ports: CommonPorts,
) : UseCase<GetRevision.Command<I>, SpecRevision<S>>(Access.Requires(Permission.EQUIPMENT_READ)) {
    /** Revision [number] of item [id]. */
    data class Command<I>(
        val id: I,
        val number: Int,
    )

    override fun execute(
        actor: Actor,
        command: Command<I>,
    ): SpecRevision<S> =
        ports.transactions.read { items.find(command.id) }?.revision(command.number)
            ?: throw NotFound("${kind.name} ${command.id} revision ${command.number}")
}

/** Finds the items of 1 kind that an actor may change in 1 catalog. */
private class Writable<I : TypedId, S>(
    private val kind: EquipmentKind<I, S>,
    private val catalog: Catalog,
    private val items: EquipmentRepository<I, S>,
) {
    /**
     * Item [id], at [expectedVersion], for a change by [actor]. A member who
     * names a global item is refused; staff naming a tenant's item find nothing.
     */
    fun find(
        actor: Actor,
        id: I,
        expectedVersion: Long,
    ): EquipmentItem<I, S> {
        val item = owned(actor, id)
        if (!item.isAt(expectedVersion)) {
            throw StaleVersion("${kind.name} $id is at ${item.version}, not $expectedVersion")
        }
        return item
    }

    private fun owned(
        actor: Actor,
        id: I,
    ): EquipmentItem<I, S> {
        val item = items.find(id)?.takeIf { it.owner == catalog.owner(actor) || it.owner == Owner.Global }
        if (item != null && item.owner != catalog.owner(actor)) throw AccessDenied(Catalog.GLOBAL.writeAccess)
        return item ?: throw NotFound("${kind.name} $id in the ${catalog.name.lowercase()} catalog")
    }
}

private fun <I : TypedId, S> event(
    kind: EquipmentKind<I, S>,
    verb: String,
    actor: Actor,
    item: EquipmentItem<I, S>,
    at: Instant,
) = RecordedEvent(
    action = "${kind.name}.$verb",
    tenantId = (item.owner as? Owner.Tenant)?.tenantId,
    actorId = actor.userId,
    target = EventTarget(kind.name, item.id.toString()),
    occurredAt = at,
    details = mapOf("revision" to item.latest.number.toString()),
)

/**
 * The use cases of 1 kind of equipment, for both catalogs: 1 bean for each
 * kind, which the kind's endpoints share.
 */
class EquipmentUseCases<I : TypedId, S>(
    kind: EquipmentKind<I, S>,
    items: EquipmentRepository<I, S>,
    files: EquipmentFiles,
    ports: CommonPorts,
) {
    val import = ImportItem(kind, Catalog.TENANT, items, files, ports)
    val importGlobal = ImportItem(kind, Catalog.GLOBAL, items, files, ports)
    val revise = ReviseItem(kind, Catalog.TENANT, items, files, ports)
    val reviseGlobal = ReviseItem(kind, Catalog.GLOBAL, items, files, ports)
    val archive = ArchiveItem(kind, Catalog.TENANT, items, ports)
    val archiveGlobal = ArchiveItem(kind, Catalog.GLOBAL, items, ports)
    val copy = CopyItem(kind, items, ports)
    val get = GetItem(kind, items, ports)
    val list = ListItems(items, ports)
    val revision = GetRevision(kind, items, ports)
}
