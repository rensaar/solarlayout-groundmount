package com.rensaar.solarlayout.project.application

import com.rensaar.solarlayout.application.Access
import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.EventTarget
import com.rensaar.solarlayout.application.NotFound
import com.rensaar.solarlayout.application.Page
import com.rensaar.solarlayout.application.PageRequest
import com.rensaar.solarlayout.application.RecordedEvent
import com.rensaar.solarlayout.application.StaleVersion
import com.rensaar.solarlayout.application.UseCase
import com.rensaar.solarlayout.project.domain.Project
import com.rensaar.solarlayout.project.domain.ProjectDetails
import com.rensaar.solarlayout.project.domain.ProjectId
import com.rensaar.solarlayout.sharedkernel.Permission
import java.time.Instant

/** Creates a project in the actor's tenant. */
class CreateProject(
    private val projects: ProjectRepository,
    private val ports: CommonPorts,
) : UseCase<ProjectDetails, Project>(Access.Requires(Permission.PROJECT_CREATE)) {
    override fun execute(
        actor: Actor,
        command: ProjectDetails,
    ): Project =
        ports.transactions.write {
            val now = ports.clock.now()
            val project = Project.create(ProjectId.next(ports.ids), actor.tenantId, command, now)
            projects.add(project, actor.userId)
            ports.events.record(event("project.created", actor, project.id, now))
            project
        }
}

/** 1 project of the actor's tenant. */
class GetProject(
    private val projects: ProjectRepository,
    private val ports: CommonPorts,
) : UseCase<ProjectId, Project>(Access.Requires(Permission.PROJECT_READ)) {
    override fun execute(
        actor: Actor,
        command: ProjectId,
    ): Project = ports.transactions.read { projects.find(command) } ?: throw NotFound("project $command")
}

/** 1 page of the actor's tenant's projects, newest first. */
class ListProjects(
    private val projects: ProjectRepository,
    private val ports: CommonPorts,
) : UseCase<PageRequest, Page<Project>>(Access.Requires(Permission.PROJECT_READ)) {
    override fun execute(
        actor: Actor,
        command: PageRequest,
    ): Page<Project> = ports.transactions.read { projects.page(command) }
}

/** Replaces a project's details, made from the version the client last read. */
class UpdateProject(
    private val projects: ProjectRepository,
    private val ports: CommonPorts,
) : UseCase<UpdateProject.Command, Project>(Access.Requires(Permission.PROJECT_UPDATE)) {
    /** New [details] for project [id], made from its version [expectedVersion]. */
    data class Command(
        val id: ProjectId,
        val expectedVersion: Long,
        val details: ProjectDetails,
    )

    override fun execute(
        actor: Actor,
        command: Command,
    ): Project =
        ports.transactions.write {
            val current = projects.find(command.id) ?: throw NotFound("project ${command.id}")
            if (!current.isAt(command.expectedVersion)) {
                throw StaleVersion("project ${command.id} is at ${current.version}, not ${command.expectedVersion}")
            }
            if (current.details == command.details) return@write current
            val now = ports.clock.now()
            val updated = projects.replace(current.revise(command.details, now), actor.userId)
            ports.events.record(event("project.updated", actor, updated.id, now))
            updated
        }
}

private fun event(
    action: String,
    actor: Actor,
    id: ProjectId,
    at: Instant,
) = RecordedEvent(
    action = action,
    tenantId = actor.tenantId,
    actorId = actor.userId,
    target = EventTarget("project", id.toString()),
    occurredAt = at,
)
