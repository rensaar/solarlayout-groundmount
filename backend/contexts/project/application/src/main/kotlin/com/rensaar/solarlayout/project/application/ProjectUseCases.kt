package com.rensaar.solarlayout.project.application

import com.rensaar.solarlayout.application.CommonPorts

/** The use cases on a tenant's projects, which their endpoints share. */
class ProjectUseCases(
    projects: ProjectRepository,
    ports: CommonPorts,
) {
    private val changes = ProjectChanges(projects, ports)

    val create = CreateProject(projects, ports)
    val get = GetProject(projects, ports)
    val list = ListProjects(projects, ports)
    val updateDetails = UpdateProjectDetails(changes)
    val updateContract = UpdateProjectContract(changes)
    val archive = ArchiveProject(changes)
    val restore = RestoreProject(changes)
    val delete = DeleteProject(changes)
}
