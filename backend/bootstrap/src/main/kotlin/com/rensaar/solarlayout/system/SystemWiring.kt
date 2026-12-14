package com.rensaar.solarlayout.system

import com.rensaar.solarlayout.system.application.BuildInfoSource
import com.rensaar.solarlayout.system.application.GetBuildInfo
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration

/**
 * The system context's use cases as beans. Application classes carry no
 * Spring annotation; each context's wiring lives here, in bootstrap (ADR 023).
 */
@Configuration(proxyBeanMethods = false)
class SystemWiring {
    @Bean
    fun getBuildInfo(source: BuildInfoSource) = GetBuildInfo(source)
}
