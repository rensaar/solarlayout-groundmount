package com.rensaar.solarlayout.project.application

import com.rensaar.solarlayout.application.Access
import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.EventTarget
import com.rensaar.solarlayout.application.Page
import com.rensaar.solarlayout.application.PageRequest
import com.rensaar.solarlayout.application.RecordedEvent
import com.rensaar.solarlayout.application.StaleVersion
import com.rensaar.solarlayout.application.UseCase
import com.rensaar.solarlayout.project.domain.Contract
import com.rensaar.solarlayout.project.domain.Project
import com.rensaar.solarlayout.project.domain.ProjectDetails
import com.rensaar.solarlayout.project.domain.ProjectId
import com.rensaar.solarlayout.sharedkernel.Permission
import java.time.Instant

/** Creates a project in the actor's tenant. */
class CreateProject(
    private val projects: ProjectRepository,
    private val ports: CommonPorts,
) : UseCase<CreateProject.Command, Project>(Access.Requires(Permission.PROJECT_CREATE)) {
    data class Command(
        val details: ProjectDetails,
        val contract: Contract? = null,
    )

    override fun execute(
        actor: Actor,
        command: Command,
    ): Project =
        ports.transactions.write {
            val now = ports.clock.now()
            val id = ProjectId.next(ports.ids)
            val project = Project.create(id, actor.tenantId, command.details, command.contract, now)
            projects.add(project, actor.userId)
            ports.events.record(event("project.created", actor, project.id, now))
            project
        }
}

/** 1 project of the actor's tenant, active or archived. */
class GetProject(
    private val projects: ProjectRepository,
    private val ports: CommonPorts,
) : UseCase<ProjectId, Project>(Access.Requires(Permission.PROJECT_READ)) {
    override fun execute(
        actor: Actor,
        command: ProjectId,
    ): Project = ports.transactions.read { projects.existing(command) }
}

/** 1 page of the actor's tenant's active or archived projects, newest first. */
class ListProjects(
    private val projects: ProjectRepository,
    private val ports: CommonPorts,
) : UseCase<ListProjects.Query, Page<Project>>(Access.Requires(Permission.PROJECT_READ)) {
    data class Query(
        val page: PageRequest,
        val state: ListedState = ListedState.ACTIVE,
    )

    override fun execute(
        actor: Actor,
        command: Query,
    ): Page<Project> = ports.transactions.read { projects.page(command.state, command.page) }
}

/** The project that a change is for, at the version the client last read. */
data class ProjectRef(
    val id: ProjectId,
    val expectedVersion: Long,
)

/**
 * Changes a project and records the event, in 1 transaction. The project's
 * state is checked before the version: archiving raises the version, so
 * someone on a page from before it is told that the project is archived, not
 * that the page is out of date.
 */
class ProjectChanges(
    private val projects: ProjectRepository,
    private val ports: CommonPorts,
) {
    internal fun change(
        actor: Actor,
        ref: ProjectRef,
        action: String,
        change: Project.(Instant) -> Project,
    ): Project =
        ports.transactions.write {
            val now = ports.clock.now()
            val current = projects.existing(ref.id)
            val changed = current.change(now)
            if (!current.isAt(ref.expectedVersion)) {
                throw StaleVersion("project ${ref.id} is at ${current.version}, not ${ref.expectedVersion}")
            }
            if (changed == current) return@write current
            val stored = projects.replace(changed, actor.userId)
            ports.events.record(event(action, actor, ref.id, now))
            stored
        }
}

/** Replaces a project's details. Its contract stays. */
class UpdateProjectDetails(
    private val changes: ProjectChanges,
) : UseCase<UpdateProjectDetails.Command, Project>(Access.Requires(Permission.PROJECT_UPDATE)) {
    data class Command(
        val project: ProjectRef,
        val details: ProjectDetails,
    )

    override fun execute(
        actor: Actor,
        command: Command,
    ): Project =
        changes.change(actor, command.project, "project.updated") { revise(details = command.details, at = it) }
}

/** Replaces a project's contract, or removes it. Its details stay. */
class UpdateProjectContract(
    private val changes: ProjectChanges,
) : UseCase<UpdateProjectContract.Command, Project>(Access.Requires(Permission.PROJECT_UPDATE)) {
    data class Command(
        val project: ProjectRef,
        val contract: Contract?,
    )

    override fun execute(
        actor: Actor,
        command: Command,
    ): Project =
        changes.change(actor, command.project, "project.updated") { revise(contract = command.contract, at = it) }
}

/** Archives an active project (ADR 046). */
class ArchiveProject(
    private val changes: ProjectChanges,
) : UseCase<ProjectRef, Project>(Access.Requires(Permission.PROJECT_ARCHIVE)) {
    override fun execute(
        actor: Actor,
        command: ProjectRef,
    ): Project = changes.change(actor, command, "project.archived") { archive(it) }
}

/** Restores an archived project, as it was (ADR 046). */
class RestoreProject(
    private val changes: ProjectChanges,
) : UseCase<ProjectRef, Project>(Access.Requires(Permission.PROJECT_RESTORE)) {
    override fun execute(
        actor: Actor,
        command: ProjectRef,
    ): Project = changes.change(actor, command, "project.restored") { restore() }
}

/** Deletes an archived project: its users no longer find it, and its record is kept (ADR 046). */
class DeleteProject(
    private val changes: ProjectChanges,
) : UseCase<ProjectRef, Unit>(Access.Requires(Permission.PROJECT_DELETE)) {
    override fun execute(
        actor: Actor,
        command: ProjectRef,
    ) {
        changes.change(actor, command, "project.deleted") { delete(it) }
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
