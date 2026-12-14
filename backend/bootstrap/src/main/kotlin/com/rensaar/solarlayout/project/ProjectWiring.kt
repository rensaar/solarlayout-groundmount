package com.rensaar.solarlayout.project

import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.project.application.CreateProject
import com.rensaar.solarlayout.project.application.GetProject
import com.rensaar.solarlayout.project.application.ListProjects
import com.rensaar.solarlayout.project.application.ProjectRepository
import com.rensaar.solarlayout.project.application.UpdateProject
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration

/** The project context's use cases as beans, over its repository (ADR 023). */
@Configuration(proxyBeanMethods = false)
class ProjectWiring(
    private val projects: ProjectRepository,
    private val ports: CommonPorts,
) {
    @Bean
    fun createProject() = CreateProject(projects, ports)

    @Bean
    fun getProject() = GetProject(projects, ports)

    @Bean
    fun listProjects() = ListProjects(projects, ports)

    @Bean
    fun updateProject() = UpdateProject(projects, ports)
}
