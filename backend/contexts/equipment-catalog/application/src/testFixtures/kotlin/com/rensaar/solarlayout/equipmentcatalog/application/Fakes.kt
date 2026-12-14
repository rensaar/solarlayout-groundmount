package com.rensaar.solarlayout.equipmentcatalog.application

import com.rensaar.solarlayout.application.ObjectStorage
import com.rensaar.solarlayout.application.Page
import com.rensaar.solarlayout.application.PageRequest
import com.rensaar.solarlayout.application.PresignedUpload
import com.rensaar.solarlayout.application.StaleVersion
import com.rensaar.solarlayout.application.StorageKey
import com.rensaar.solarlayout.equipmentcatalog.domain.EquipmentItem
import com.rensaar.solarlayout.equipmentcatalog.domain.InverterId
import com.rensaar.solarlayout.equipmentcatalog.domain.InverterSpec
import com.rensaar.solarlayout.equipmentcatalog.domain.Owner
import com.rensaar.solarlayout.equipmentcatalog.domain.PvModuleId
import com.rensaar.solarlayout.equipmentcatalog.domain.PvModuleSpec
import com.rensaar.solarlayout.equipmentcatalog.domain.inverterSpec
import com.rensaar.solarlayout.equipmentcatalog.domain.pvModuleSpec
import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.TypedId
import com.rensaar.solarlayout.sharedkernel.UserId
import java.net.URI
import java.time.Instant

/** Storage in memory: an upload is a PUT the test makes with [put]. */
class FakeStorage : ObjectStorage {
    val objects = mutableMapOf<String, ByteArray>()

    fun put(
        key: String,
        bytes: ByteArray,
    ) {
        objects[key] = bytes
    }

    override fun presignUpload(
        key: StorageKey,
        sizeBytes: Long,
    ) = PresignedUpload(
        key,
        URI.create("http://storage.test/${key.value}"),
        emptyMap(),
        Instant.parse("2026-12-14T09:45:00Z"),
    )

    override fun read(key: StorageKey): ByteArray? = objects[key.value]
}

/**
 * Reads a file's text as its spec: "pv-module <model>" or "inverter".
 * "incomplete" lacks 2 values; anything else is the wrong kind.
 */
class FakeSpecReader : SpecFileReader {
    override fun pvModule(bytes: ByteArray): PvModuleSpec {
        val text = bytes.decodeToString()
        if (text == "incomplete") throw UnreadableSpecFile.Incomplete(listOf("PNom", "Voc"))
        if (!text.startsWith("pv-module")) throw UnreadableSpecFile.WrongKind("PAN")
        return pvModuleSpec(model = text.removePrefix("pv-module").trim().ifEmpty { "585" })
    }

    override fun inverter(bytes: ByteArray): InverterSpec {
        if (bytes.decodeToString() != "inverter") throw UnreadableSpecFile.WrongKind("OND")
        return inverterSpec()
    }
}

/**
 * Items in memory with the tenant filter the `@TenantId` column makes: the
 * global items and those of [tenant] are seen. Newest first by ID, with the
 * version check the version column makes.
 */
open class FakeItems<I : TypedId, S> : EquipmentRepository<I, S> {
    val rows = mutableMapOf<I, EquipmentItem<I, S>>()

    /** The tenant of the current request. */
    var tenant: TenantId? = null

    private fun visible(item: EquipmentItem<I, S>) =
        item.owner == Owner.Global || item.owner == tenant?.let(Owner::Tenant)

    override fun find(id: I) = rows[id]?.takeIf(::visible)

    override fun page(
        catalog: Catalog,
        request: PageRequest,
    ): Page<EquipmentItem<I, S>> {
        val inCatalog =
            rows.values
                .filter { visible(it) && !it.archived && (it.owner == Owner.Global) == (catalog == Catalog.GLOBAL) }
                .sortedByDescending { it.id.uuid }
        val after = request.after?.let { cursor -> inCatalog.dropWhile { it.id.uuid >= cursor } } ?: inCatalog
        return Page.of(after.take(request.limit + 1), request.limit)
    }

    override fun add(
        item: EquipmentItem<I, S>,
        by: UserId,
    ) {
        rows[item.id] = item
    }

    override fun replace(
        item: EquipmentItem<I, S>,
        by: UserId,
    ): EquipmentItem<I, S> {
        val stored = checkNotNull(rows[item.id])
        if (stored.version != item.version) throw StaleVersion("${item.id}")
        return item.copy(version = item.version + 1).also { rows[item.id] = it }
    }
}

class FakePvModules :
    FakeItems<PvModuleId, PvModuleSpec>(),
    PvModuleRepository

class FakeInverters :
    FakeItems<InverterId, InverterSpec>(),
    InverterRepository
