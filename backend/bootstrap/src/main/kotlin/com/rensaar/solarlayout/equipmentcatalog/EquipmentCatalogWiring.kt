package com.rensaar.solarlayout.equipmentcatalog

import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.ObjectStorage
import com.rensaar.solarlayout.equipmentcatalog.application.Catalog
import com.rensaar.solarlayout.equipmentcatalog.application.EquipmentFiles
import com.rensaar.solarlayout.equipmentcatalog.application.EquipmentKind
import com.rensaar.solarlayout.equipmentcatalog.application.EquipmentUseCases
import com.rensaar.solarlayout.equipmentcatalog.application.GetFileLimit
import com.rensaar.solarlayout.equipmentcatalog.application.InverterRepository
import com.rensaar.solarlayout.equipmentcatalog.application.PvModuleRepository
import com.rensaar.solarlayout.equipmentcatalog.application.SpecFileReader
import com.rensaar.solarlayout.equipmentcatalog.application.StartUpload
import com.rensaar.solarlayout.equipmentcatalog.domain.InverterId
import com.rensaar.solarlayout.equipmentcatalog.domain.InverterSpec
import com.rensaar.solarlayout.equipmentcatalog.domain.PvModuleId
import com.rensaar.solarlayout.equipmentcatalog.domain.PvModuleSpec
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration

/**
 * The equipment catalog's use cases as beans (ADR 023): 1 group for each
 * kind, and 1 upload use case for each catalog. The web adapter names the 2
 * upload beans by these method names.
 */
@Configuration(proxyBeanMethods = false)
class EquipmentCatalogWiring(
    private val storage: ObjectStorage,
    private val ports: CommonPorts,
) {
    @Bean
    fun equipmentFiles(reader: SpecFileReader) = EquipmentFiles(storage, reader)

    @Bean
    fun getFileLimit() = GetFileLimit()

    @Bean
    fun startTenantUpload() = StartUpload(Catalog.TENANT, storage, ports)

    @Bean
    fun startGlobalUpload() = StartUpload(Catalog.GLOBAL, storage, ports)

    @Bean
    fun pvModuleUseCases(
        modules: PvModuleRepository,
        files: EquipmentFiles,
    ): EquipmentUseCases<PvModuleId, PvModuleSpec> = EquipmentUseCases(EquipmentKind.PV_MODULE, modules, files, ports)

    @Bean
    fun inverterUseCases(
        inverters: InverterRepository,
        files: EquipmentFiles,
    ): EquipmentUseCases<InverterId, InverterSpec> = EquipmentUseCases(EquipmentKind.INVERTER, inverters, files, ports)
}
