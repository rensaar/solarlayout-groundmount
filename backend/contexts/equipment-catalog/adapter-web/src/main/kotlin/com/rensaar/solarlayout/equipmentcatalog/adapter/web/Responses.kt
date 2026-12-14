package com.rensaar.solarlayout.equipmentcatalog.adapter.web

import com.rensaar.solarlayout.application.PresignedUpload
import com.rensaar.solarlayout.equipmentcatalog.domain.EquipmentItem
import com.rensaar.solarlayout.equipmentcatalog.domain.InverterSpec
import com.rensaar.solarlayout.equipmentcatalog.domain.Owner
import com.rensaar.solarlayout.equipmentcatalog.domain.PvModuleSpec
import com.rensaar.solarlayout.equipmentcatalog.domain.SpecRevision
import com.rensaar.solarlayout.sharedkernel.TypedId
import org.springframework.core.convert.converter.Converter
import org.springframework.stereotype.Component
import java.time.Instant
import java.time.OffsetDateTime
import java.time.ZoneOffset
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.Catalog as ApiCatalog
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.Inverter as ApiInverter
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.InverterRevision as ApiInverterRevision
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.PvModule as ApiPvModule
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.PvModuleRevision as ApiPvModuleRevision
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.RevisionSummary as ApiRevisionSummary
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.SourceFile as ApiSourceFile
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.Upload as ApiUpload
import com.rensaar.solarlayout.equipmentcatalog.application.Catalog as AppCatalog

// The contract's shapes of the catalog's items (contracts/equipment-catalog.yaml).
// The storage key of a revision's file stays inside: the API shows its name,
// size and digest.

internal fun Instant.utc(): OffsetDateTime = atOffset(ZoneOffset.UTC)

internal fun ApiCatalog.toCatalog() = if (this == ApiCatalog.GLOBAL) AppCatalog.GLOBAL else AppCatalog.TENANT

private fun Owner.toCatalog() = if (this == Owner.Global) ApiCatalog.GLOBAL else ApiCatalog.TENANT

internal fun PresignedUpload.toResponse() = ApiUpload(key.value, url, headers, expiresAt.utc())

private fun SpecRevision<*>.file() = ApiSourceFile(source.name, source.sizeBytes, source.sha256)

private fun EquipmentItem<*, *>.summaries() =
    revisions.map {
        ApiRevisionSummary(it.number, it.createdAt.utc(), it.file())
    }

internal fun SpecRevision<PvModuleSpec>.toPvModuleRevision() =
    ApiPvModuleRevision(number, createdAt.utc(), file(), spec.toResponse())

internal fun SpecRevision<InverterSpec>.toInverterRevision() =
    ApiInverterRevision(number, createdAt.utc(), file(), spec.toResponse())

internal fun <I : TypedId> EquipmentItem<I, PvModuleSpec>.toPvModule() =
    ApiPvModule(
        id = id.toString(),
        catalog = owner.toCatalog(),
        latest = latest.toPvModuleRevision(),
        revisions = summaries(),
        version = version,
        createdAt = createdAt.utc(),
        updatedAt = updatedAt.utc(),
        copiedFrom = copiedFrom?.toString(),
        archivedAt = archivedAt?.utc(),
    )

internal fun <I : TypedId> EquipmentItem<I, InverterSpec>.toInverter() =
    ApiInverter(
        id = id.toString(),
        catalog = owner.toCatalog(),
        latest = latest.toInverterRevision(),
        revisions = summaries(),
        version = version,
        createdAt = createdAt.utc(),
        updatedAt = updatedAt.utc(),
        copiedFrom = copiedFrom?.toString(),
        archivedAt = archivedAt?.utc(),
    )

/** Reads the `catalog` query parameter in the contract's form, `tenant` or `global`. */
@Component
class CatalogConverter : Converter<String, ApiCatalog> {
    override fun convert(source: String): ApiCatalog = ApiCatalog.forValue(source)
}
