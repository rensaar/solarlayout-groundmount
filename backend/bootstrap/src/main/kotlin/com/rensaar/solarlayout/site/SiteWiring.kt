package com.rensaar.solarlayout.site

import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.NotFound
import com.rensaar.solarlayout.application.ObjectStorage
import com.rensaar.solarlayout.project.application.ProjectUseCases
import com.rensaar.solarlayout.project.domain.ProjectState
import com.rensaar.solarlayout.site.application.DefaultSetbacks
import com.rensaar.solarlayout.site.application.GetLandFileLimits
import com.rensaar.solarlayout.site.application.LandFileLimit
import com.rensaar.solarlayout.site.application.LandFileReader
import com.rensaar.solarlayout.site.application.LandFiles
import com.rensaar.solarlayout.site.application.ProjectStanding
import com.rensaar.solarlayout.site.application.Projects
import com.rensaar.solarlayout.site.application.SiteImportRepository
import com.rensaar.solarlayout.site.application.SiteRepository
import com.rensaar.solarlayout.site.application.SiteRevisionRepository
import com.rensaar.solarlayout.site.application.SiteRules
import com.rensaar.solarlayout.site.application.SiteStores
import com.rensaar.solarlayout.site.application.SiteUseCases
import com.rensaar.solarlayout.site.application.StartLandFileUpload
import com.rensaar.solarlayout.site.application.WordList
import com.rensaar.solarlayout.site.domain.Area
import com.rensaar.solarlayout.site.domain.AreaLimit
import com.rensaar.solarlayout.site.domain.DefaultNames
import com.rensaar.solarlayout.site.domain.TimeZones
import com.rensaar.solarlayout.web.LogContext
import org.springframework.boot.context.properties.ConfigurationProperties
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.util.unit.DataSize
import com.rensaar.solarlayout.project.domain.ProjectId as ProjectContextId

/**
 * The site context's settings. [landFileMaxSize] is the largest land file
 * accepted (Q52), and [areaLimitHectares] the most land of an import (Q117).
 */
@ConfigurationProperties("solarlayout.site")
data class SiteProperties(
    val landFileMaxSize: DataSize = DataSize.ofMegabytes(DEFAULT_LAND_FILE_MEGABYTES),
    val areaLimitHectares: Double = DEFAULT_AREA_LIMIT_HECTARES,
)

private const val DEFAULT_LAND_FILE_MEGABYTES = 25L
private const val DEFAULT_AREA_LIMIT_HECTARES = 10_000.0
private const val SQUARE_METRES_IN_A_HECTARE = 10_000.0

/** The site context's use cases as beans (ADR 023), with its question to the project context. */
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(SiteProperties::class)
class SiteWiring(
    private val storage: ObjectStorage,
    private val ports: CommonPorts,
    private val properties: SiteProperties,
) {
    @Bean
    fun landFileLimit() = LandFileLimit(properties.landFileMaxSize.toBytes())

    @Bean
    fun startLandFileUpload(limit: LandFileLimit) = StartLandFileUpload(storage, ports, limit)

    @Bean
    fun getLandFileLimits(limit: LandFileLimit) = GetLandFileLimits(limit)

    /**
     * A site asks for a project through the project context's own use case, so its access rules hold. Each operation
     * on an import or a site asks, so its log lines name the project from here on.
     */
    @Bean
    fun siteProjects(projects: ProjectUseCases) =
        Projects { actor, id ->
            LogContext.setProject("$id")
            try {
                when (projects.get(actor, ProjectContextId(id.uuid)).state) {
                    ProjectState.Active -> ProjectStanding.CHANGEABLE
                    is ProjectState.Archived -> ProjectStanding.READ_ONLY
                    is ProjectState.Deleted -> ProjectStanding.NOT_FOUND
                }
            } catch (_: NotFound) {
                ProjectStanding.NOT_FOUND
            }
        }

    @Bean
    fun siteStores(
        imports: SiteImportRepository,
        sites: SiteRepository,
        revisions: SiteRevisionRepository,
        setbacks: DefaultSetbacks,
        wordList: WordList,
    ) = SiteStores(imports, sites, revisions, setbacks, wordList, areaLimit())

    private fun areaLimit() = AreaLimit(Area(properties.areaLimitHectares * SQUARE_METRES_IN_A_HECTARE))

    @Bean
    fun siteRules(
        names: DefaultNames,
        timeZones: TimeZones,
    ) = SiteRules(names, timeZones)

    @Bean
    fun siteUseCases(
        stores: SiteStores,
        reader: LandFileReader,
        projects: Projects,
        rules: SiteRules,
    ) = SiteUseCases(stores, LandFiles(storage, reader), projects, rules, ports)
}
