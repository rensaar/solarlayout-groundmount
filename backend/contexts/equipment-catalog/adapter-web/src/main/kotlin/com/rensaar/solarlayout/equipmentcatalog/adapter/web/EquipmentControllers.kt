package com.rensaar.solarlayout.equipmentcatalog.adapter.web

import com.rensaar.solarlayout.application.Page
import com.rensaar.solarlayout.application.PageRequest
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.Catalog
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.EquipmentAdminApi
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.EquipmentFileLimits
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.FileImport
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.Inverter
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.InverterCopy
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.InverterPage
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.InverterRevision
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.InvertersApi
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.PvModule
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.PvModuleCopy
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.PvModulePage
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.PvModuleRevision
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.PvModulesApi
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.Upload
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.UploadRequest
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.UploadsApi
import com.rensaar.solarlayout.equipmentcatalog.application.ArchiveItem
import com.rensaar.solarlayout.equipmentcatalog.application.EquipmentUseCases
import com.rensaar.solarlayout.equipmentcatalog.application.GetFileLimit
import com.rensaar.solarlayout.equipmentcatalog.application.GetRevision
import com.rensaar.solarlayout.equipmentcatalog.application.ListItems
import com.rensaar.solarlayout.equipmentcatalog.application.ReviseItem
import com.rensaar.solarlayout.equipmentcatalog.application.StartUpload
import com.rensaar.solarlayout.equipmentcatalog.domain.EquipmentItem
import com.rensaar.solarlayout.equipmentcatalog.domain.InverterId
import com.rensaar.solarlayout.equipmentcatalog.domain.InverterSpec
import com.rensaar.solarlayout.equipmentcatalog.domain.PvModuleId
import com.rensaar.solarlayout.equipmentcatalog.domain.PvModuleSpec
import com.rensaar.solarlayout.sharedkernel.TypedId
import com.rensaar.solarlayout.web.CurrentActor
import com.rensaar.solarlayout.web.Cursors
import com.rensaar.solarlayout.web.ETags
import org.springframework.beans.factory.annotation.Qualifier
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.util.UriComponentsBuilder
import java.net.URI
import com.rensaar.solarlayout.equipmentcatalog.application.FileImport as ImportCommand

// The equipment catalog endpoints (contracts/equipment-catalog.yaml). Each
// turns the request into a use case's command and the result into the
// contract's shape; the Idempotency-Key is the shared filter's (ADR 031).

/** The bean names of the 2 upload use cases, 1 for each catalog. */
object UploadBeans {
    const val TENANT = "startTenantUpload"
    const val GLOBAL = "startGlobalUpload"
}

/** Uploads of equipment files to the tenant's part of storage, and the largest file accepted. */
@RestController
class UploadsController(
    @param:Qualifier(UploadBeans.TENANT) private val startUpload: StartUpload,
    private val getFileLimit: GetFileLimit,
) : UploadsApi {
    override fun getEquipmentFileLimits(): ResponseEntity<EquipmentFileLimits> =
        ResponseEntity.ok(EquipmentFileLimits(getFileLimit(CurrentActor.get(), Unit)))

    override fun createEquipmentUpload(uploadRequest: UploadRequest): ResponseEntity<Upload> =
        ResponseEntity
            .status(HttpStatus.CREATED)
            .body(startUpload(CurrentActor.get(), uploadRequest.toCommand()).toResponse())
}

/** The PV modules of the global catalog and the tenant's. */
@RestController
class PvModulesController(
    private val modules: EquipmentUseCases<PvModuleId, PvModuleSpec>,
) : PvModulesApi {
    override fun listPvModules(
        catalog: Catalog,
        cursor: String?,
        limit: Int,
    ): ResponseEntity<PvModulePage> {
        val page = modules.list(CurrentActor.get(), listCommand(catalog, cursor, limit))
        return ResponseEntity.ok(
            PvModulePage(
                page.items.map { it.toPvModule() },
                page.next(PvModulesApi.PATH_LIST_PV_MODULES, catalog, limit),
            ),
        )
    }

    override fun importPvModule(
        fileImport: FileImport,
        idempotencyKey: String?,
    ): ResponseEntity<PvModule> = created(modules.import(CurrentActor.get(), fileImport.toCommand()))

    override fun copyPvModule(
        pvModuleCopy: PvModuleCopy,
        idempotencyKey: String?,
    ): ResponseEntity<PvModule> = created(modules.copy(CurrentActor.get(), PvModuleId.parse(pvModuleCopy.source)))

    override fun getPvModule(pvModuleId: String): ResponseEntity<PvModule> =
        ok(modules.get(CurrentActor.get(), PvModuleId.parse(pvModuleId)))

    override fun getPvModuleRevision(
        pvModuleId: String,
        number: Int,
    ): ResponseEntity<PvModuleRevision> =
        ResponseEntity.ok(
            modules
                .revision(
                    CurrentActor.get(),
                    GetRevision.Command(PvModuleId.parse(pvModuleId), number),
                ).toPvModuleRevision(),
        )

    override fun revisePvModule(
        ifMatch: String,
        pvModuleId: String,
        fileImport: FileImport,
    ): ResponseEntity<PvModule> =
        ok(
            modules.revise(
                CurrentActor.get(),
                ReviseItem.Command(PvModuleId.parse(pvModuleId), ETags.versionIn(ifMatch), fileImport.toCommand()),
            ),
        )

    override fun archivePvModule(
        ifMatch: String,
        pvModuleId: String,
    ): ResponseEntity<PvModule> =
        ok(
            modules.archive(
                CurrentActor.get(),
                ArchiveItem.Command(PvModuleId.parse(pvModuleId), ETags.versionIn(ifMatch)),
            ),
        )
}

/** The inverters of the global catalog and the tenant's. */
@RestController
class InvertersController(
    private val inverters: EquipmentUseCases<InverterId, InverterSpec>,
) : InvertersApi {
    override fun listInverters(
        catalog: Catalog,
        cursor: String?,
        limit: Int,
    ): ResponseEntity<InverterPage> {
        val page = inverters.list(CurrentActor.get(), listCommand(catalog, cursor, limit))
        return ResponseEntity.ok(
            InverterPage(
                page.items.map { it.toInverter() },
                page.next(InvertersApi.PATH_LIST_INVERTERS, catalog, limit),
            ),
        )
    }

    override fun importInverter(
        fileImport: FileImport,
        idempotencyKey: String?,
    ): ResponseEntity<Inverter> = created(inverters.import(CurrentActor.get(), fileImport.toCommand()))

    override fun copyInverter(
        inverterCopy: InverterCopy,
        idempotencyKey: String?,
    ): ResponseEntity<Inverter> = created(inverters.copy(CurrentActor.get(), InverterId.parse(inverterCopy.source)))

    override fun getInverter(inverterId: String): ResponseEntity<Inverter> =
        ok(inverters.get(CurrentActor.get(), InverterId.parse(inverterId)))

    override fun getInverterRevision(
        inverterId: String,
        number: Int,
    ): ResponseEntity<InverterRevision> =
        ResponseEntity.ok(
            inverters
                .revision(
                    CurrentActor.get(),
                    GetRevision.Command(InverterId.parse(inverterId), number),
                ).toInverterRevision(),
        )

    override fun reviseInverter(
        ifMatch: String,
        inverterId: String,
        fileImport: FileImport,
    ): ResponseEntity<Inverter> =
        ok(
            inverters.revise(
                CurrentActor.get(),
                ReviseItem.Command(InverterId.parse(inverterId), ETags.versionIn(ifMatch), fileImport.toCommand()),
            ),
        )

    override fun archiveInverter(
        ifMatch: String,
        inverterId: String,
    ): ResponseEntity<Inverter> =
        ok(
            inverters.archive(
                CurrentActor.get(),
                ArchiveItem.Command(InverterId.parse(inverterId), ETags.versionIn(ifMatch)),
            ),
        )
}

/** The global catalog, for platform staff, under `/v1/admin` (ADR 013). */
@RestController
class EquipmentAdminController(
    @param:Qualifier(UploadBeans.GLOBAL) private val startUpload: StartUpload,
    private val modules: EquipmentUseCases<PvModuleId, PvModuleSpec>,
    private val inverters: EquipmentUseCases<InverterId, InverterSpec>,
) : EquipmentAdminApi {
    override fun createGlobalEquipmentUpload(uploadRequest: UploadRequest): ResponseEntity<Upload> =
        ResponseEntity
            .status(HttpStatus.CREATED)
            .body(startUpload(CurrentActor.get(), uploadRequest.toCommand()).toResponse())

    override fun importGlobalPvModule(
        fileImport: FileImport,
        idempotencyKey: String?,
    ): ResponseEntity<PvModule> = created(modules.importGlobal(CurrentActor.get(), fileImport.toCommand()))

    override fun reviseGlobalPvModule(
        ifMatch: String,
        pvModuleId: String,
        fileImport: FileImport,
    ): ResponseEntity<PvModule> =
        ok(
            modules.reviseGlobal(
                CurrentActor.get(),
                ReviseItem.Command(PvModuleId.parse(pvModuleId), ETags.versionIn(ifMatch), fileImport.toCommand()),
            ),
        )

    override fun archiveGlobalPvModule(
        ifMatch: String,
        pvModuleId: String,
    ): ResponseEntity<PvModule> =
        ok(
            modules.archiveGlobal(
                CurrentActor.get(),
                ArchiveItem.Command(PvModuleId.parse(pvModuleId), ETags.versionIn(ifMatch)),
            ),
        )

    override fun importGlobalInverter(
        fileImport: FileImport,
        idempotencyKey: String?,
    ): ResponseEntity<Inverter> = created(inverters.importGlobal(CurrentActor.get(), fileImport.toCommand()))

    override fun reviseGlobalInverter(
        ifMatch: String,
        inverterId: String,
        fileImport: FileImport,
    ): ResponseEntity<Inverter> =
        ok(
            inverters.reviseGlobal(
                CurrentActor.get(),
                ReviseItem.Command(InverterId.parse(inverterId), ETags.versionIn(ifMatch), fileImport.toCommand()),
            ),
        )

    override fun archiveGlobalInverter(
        ifMatch: String,
        inverterId: String,
    ): ResponseEntity<Inverter> =
        ok(
            inverters.archiveGlobal(
                CurrentActor.get(),
                ArchiveItem.Command(InverterId.parse(inverterId), ETags.versionIn(ifMatch)),
            ),
        )
}

private fun UploadRequest.toCommand() = StartUpload.Command(fileName, sizeBytes)

private fun FileImport.toCommand() = ImportCommand.of(key, fileName)

private fun listCommand(
    catalog: Catalog,
    cursor: String?,
    limit: Int,
) = ListItems.Command(catalog.toCatalog(), PageRequest(cursor?.let(Cursors::idIn), limit))

@JvmName("createdPvModule")
private fun <I : TypedId> created(item: EquipmentItem<I, PvModuleSpec>) =
    ResponseEntity
        .created(URI.create("${PvModulesApi.PATH_LIST_PV_MODULES}/${item.id}"))
        .eTag(ETags.of(item.version))
        .body(item.toPvModule())

@JvmName("createdInverter")
private fun <I : TypedId> created(item: EquipmentItem<I, InverterSpec>) =
    ResponseEntity
        .created(URI.create("${InvertersApi.PATH_LIST_INVERTERS}/${item.id}"))
        .eTag(ETags.of(item.version))
        .body(item.toInverter())

@JvmName("okPvModule")
private fun <I : TypedId> ok(item: EquipmentItem<I, PvModuleSpec>) =
    ResponseEntity.ok().eTag(ETags.of(item.version)).body(item.toPvModule())

@JvmName("okInverter")
private fun <I : TypedId> ok(item: EquipmentItem<I, InverterSpec>) =
    ResponseEntity.ok().eTag(ETags.of(item.version)).body(item.toInverter())

private fun Page<out EquipmentItem<*, *>>.next(
    path: String,
    catalog: Catalog,
    limit: Int,
): String? =
    items.lastOrNull()?.takeIf { hasMore }?.let { last ->
        UriComponentsBuilder
            .fromPath(path)
            .queryParam("catalog", catalog.value)
            .queryParam("limit", limit)
            .queryParam("cursor", Cursors.of(last.id.uuid))
            .toUriString()
    }
