package com.rensaar.solarlayout.project

import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.project.application.ProjectRepository
import com.rensaar.solarlayout.project.application.ProjectUseCases
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration

/** The project context's use cases as a bean, over its repository (ADR 023). */
@Configuration(proxyBeanMethods = false)
class ProjectWiring {
    @Bean
    fun projectUseCases(
        projects: ProjectRepository,
        ports: CommonPorts,
    ) = ProjectUseCases(projects, ports)
}
