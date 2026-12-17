package com.rensaar.solarlayout.site

import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.NotFound
import com.rensaar.solarlayout.application.ObjectStorage
import com.rensaar.solarlayout.project.application.GetProject
import com.rensaar.solarlayout.site.application.DefaultSetbacks
import com.rensaar.solarlayout.site.application.LandFileReader
import com.rensaar.solarlayout.site.application.LandFiles
import com.rensaar.solarlayout.site.application.Projects
import com.rensaar.solarlayout.site.application.SiteImportRepository
import com.rensaar.solarlayout.site.application.SiteRepository
import com.rensaar.solarlayout.site.application.SiteRevisionRepository
import com.rensaar.solarlayout.site.application.SiteRules
import com.rensaar.solarlayout.site.application.SiteStores
import com.rensaar.solarlayout.site.application.SiteUseCases
import com.rensaar.solarlayout.site.application.StartLandFileUpload
import com.rensaar.solarlayout.site.domain.DefaultNames
import com.rensaar.solarlayout.site.domain.TimeZones
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import com.rensaar.solarlayout.project.domain.ProjectId as ProjectContextId

/** The site context's use cases as beans (ADR 023), with its question to the project context. */
@Configuration(proxyBeanMethods = false)
class SiteWiring(
    private val storage: ObjectStorage,
    private val ports: CommonPorts,
) {
    @Bean
    fun startLandFileUpload() = StartLandFileUpload(storage, ports)

    /** A site asks for a project through the project context's own use case, so its access rules hold. */
    @Bean
    fun siteProjects(getProject: GetProject) =
        Projects { actor, id ->
            try {
                getProject(actor, ProjectContextId(id.uuid))
                true
            } catch (_: NotFound) {
                false
            }
        }

    @Bean
    fun siteStores(
        imports: SiteImportRepository,
        sites: SiteRepository,
        revisions: SiteRevisionRepository,
        setbacks: DefaultSetbacks,
    ) = SiteStores(imports, sites, revisions, setbacks)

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
