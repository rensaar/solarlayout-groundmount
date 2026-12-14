package com.rensaar.solarlayout.equipmentcatalog.domain

import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.TypedId
import com.rensaar.solarlayout.sharedkernel.TypedIdKind
import java.time.Instant
import java.util.UUID

/** A PV module in the catalog (architecture, "Core domain model"). */
@JvmInline
value class PvModuleId(
    override val uuid: UUID,
) : TypedId {
    override fun toString(): String = format(this)

    companion object : TypedIdKind<PvModuleId>("modl", ::PvModuleId)
}

/** An inverter in the catalog (architecture, "Core domain model"). */
@JvmInline
value class InverterId(
    override val uuid: UUID,
) : TypedId {
    override fun toString(): String = format(this)

    companion object : TypedIdKind<InverterId>("invrt", ::InverterId)
}

/** Who owns an item: platform staff, for every tenant to read, or 1 tenant (ADR 032). */
sealed interface Owner {
    data object Global : Owner

    data class Tenant(
        val tenantId: TenantId,
    ) : Owner
}

/**
 * The original file a revision came from, kept in object storage (ADR 033).
 * [sha256] is the hex digest of its bytes.
 */
data class SourceFile(
    val key: String,
    val name: String,
    val sizeBytes: Long,
    val sha256: String,
)

/** 1 numbered, unchanging set of an item's values, and the file they came from. */
data class SpecRevision<S>(
    val number: Int,
    val spec: S,
    val source: SourceFile,
    val createdAt: Instant,
)

/** A design pins an item's revision by the item's ID and the revision's number (ADR 017, ADR 032). */
data class PinnedRevision<I : TypedId>(
    val itemId: I,
    val number: Int,
)

/** An archived item takes no new revision and cannot be copied. The API answers 409. */
class ItemArchived(
    what: String,
) : RuntimeException("Archived: $what")

/**
 * A PV module or an inverter: an ID, its owner and its revisions, newest
 * last. [version] counts its changes: the API shows it as the ETag
 * (ADR 031). Revisions never change and are never removed, archived or not
 * (ADR 017).
 */
data class EquipmentItem<I : TypedId, S>(
    val id: I,
    val owner: Owner,
    /** The global item this tenant item was copied from, if any. */
    val copiedFrom: I?,
    val revisions: List<SpecRevision<S>>,
    val archivedAt: Instant?,
    val version: Long,
    val createdAt: Instant,
    val updatedAt: Instant,
) {
    init {
        require(revisions.isNotEmpty()) { "An item has at least 1 revision" }
        require(revisions.map { it.number } == (1..revisions.size).toList()) {
            "Revisions are numbered from 1 with no gaps"
        }
        require(copiedFrom == null || owner is Owner.Tenant) { "Only a tenant item is copied from a global item" }
    }

    val latest: SpecRevision<S> get() = revisions.last()

    val archived: Boolean get() = archivedAt != null

    /** True when [expectedVersion] is this item's version: a change made from it may go ahead. */
    fun isAt(expectedVersion: Long) = version == expectedVersion

    /** Revision [number], archived or not; null when there is none. */
    fun revision(number: Int): SpecRevision<S>? = revisions.getOrNull(number - 1)

    /** The item with [spec] from [source] as its next revision. The store sets the next version. */
    fun revise(
        spec: S,
        source: SourceFile,
        at: Instant,
    ): EquipmentItem<I, S> {
        if (archived) throw ItemArchived("$id")
        return copy(revisions = revisions + SpecRevision(revisions.size + 1, spec, source, at), updatedAt = at)
    }

    /** The item archived [at] a time. Archiving an archived item changes nothing. */
    fun archive(at: Instant): EquipmentItem<I, S> = if (archived) this else copy(archivedAt = at, updatedAt = at)

    /**
     * A new item [newId] for [tenantId], copied from this global item: its
     * revision 1 is this item's latest revision, file included (ADR 032).
     */
    fun copyFor(
        tenantId: TenantId,
        newId: I,
        at: Instant,
    ): EquipmentItem<I, S> {
        require(owner == Owner.Global) { "Only a global item is copied" }
        if (archived) throw ItemArchived("$id")
        return create(newId, Owner.Tenant(tenantId), latest.spec, latest.source, at).copy(copiedFrom = id)
    }

    companion object {
        /** A new item at version 0, with [spec] from [source] as revision 1. */
        fun <I : TypedId, S> create(
            id: I,
            owner: Owner,
            spec: S,
            source: SourceFile,
            at: Instant,
        ) = EquipmentItem(
            id = id,
            owner = owner,
            copiedFrom = null,
            revisions = listOf(SpecRevision(1, spec, source, at)),
            archivedAt = null,
            version = 0,
            createdAt = at,
            updatedAt = at,
        )
    }
}

typealias PvModule = EquipmentItem<PvModuleId, PvModuleSpec>

typealias Inverter = EquipmentItem<InverterId, InverterSpec>
