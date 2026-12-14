package com.rensaar.solarlayout.project.adapter.web

import com.rensaar.solarlayout.application.Page
import com.rensaar.solarlayout.application.PageRequest
import com.rensaar.solarlayout.application.invoke
import com.rensaar.solarlayout.project.adapter.web.api.Power
import com.rensaar.solarlayout.project.adapter.web.api.ProjectInput
import com.rensaar.solarlayout.project.adapter.web.api.ProjectPage
import com.rensaar.solarlayout.project.adapter.web.api.ProjectsApi
import com.rensaar.solarlayout.project.application.CreateProject
import com.rensaar.solarlayout.project.application.GetProject
import com.rensaar.solarlayout.project.application.ListProjects
import com.rensaar.solarlayout.project.application.UpdateProject
import com.rensaar.solarlayout.project.domain.Project
import com.rensaar.solarlayout.project.domain.ProjectDetails
import com.rensaar.solarlayout.project.domain.ProjectId
import com.rensaar.solarlayout.web.CurrentActor
import com.rensaar.solarlayout.web.Cursors
import com.rensaar.solarlayout.web.ETags
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.util.UriComponentsBuilder
import java.net.URI
import java.time.ZoneOffset
import com.rensaar.solarlayout.project.adapter.web.api.Project as ProjectResponse
import com.rensaar.solarlayout.sharedkernel.Power as Watts

/**
 * The project endpoints (contracts/project.yaml). Each turns the request
 * into a use case's command and the result into the contract's shape; the
 * Idempotency-Key is the shared filter's (ADR 031).
 */
@RestController
class ProjectsController(
    private val createProject: CreateProject,
    private val getProject: GetProject,
    private val listProjects: ListProjects,
    private val updateProject: UpdateProject,
) : ProjectsApi {
    override fun createProject(
        projectInput: ProjectInput,
        idempotencyKey: String?,
    ): ResponseEntity<ProjectResponse> {
        val project = createProject(CurrentActor.get(), projectInput.toDetails())
        return ResponseEntity
            .created(URI.create("/v1/projects/${project.id}"))
            .eTag(ETags.of(project.version))
            .body(project.toResponse())
    }

    override fun getProject(projectId: String): ResponseEntity<ProjectResponse> {
        val project = getProject(CurrentActor.get(), ProjectId.parse(projectId))
        return ResponseEntity.ok().eTag(ETags.of(project.version)).body(project.toResponse())
    }

    override fun listProjects(
        cursor: String?,
        limit: Int,
    ): ResponseEntity<ProjectPage> {
        val page = listProjects(CurrentActor.get(), PageRequest(cursor?.let(Cursors::idIn), limit))
        return ResponseEntity.ok(ProjectPage(items = page.items.map { it.toResponse() }, next = page.next(limit)))
    }

    override fun updateProject(
        ifMatch: String,
        projectId: String,
        projectInput: ProjectInput,
    ): ResponseEntity<ProjectResponse> {
        val command =
            UpdateProject.Command(ProjectId.parse(projectId), ETags.versionIn(ifMatch), projectInput.toDetails())
        val project = updateProject(CurrentActor.get(), command)
        return ResponseEntity.ok().eTag(ETags.of(project.version)).body(project.toResponse())
    }

    private fun Page<Project>.next(limit: Int): String? =
        items.lastOrNull()?.takeIf { hasMore }?.let { last ->
            UriComponentsBuilder
                .fromPath(ProjectsApi.PATH_LIST_PROJECTS)
                .queryParam("limit", limit)
                .queryParam("cursor", Cursors.of(last.id.uuid))
                .toUriString()
        }
}

private fun ProjectInput.toDetails() =
    ProjectDetails.of(name, description, notes, contractedCapacityAc?.let { Watts(it.`value`) }, offtaker)

private fun Project.toResponse() =
    ProjectResponse(
        id = id.toString(),
        name = details.name,
        description = details.description,
        notes = details.notes,
        offtaker = details.offtaker,
        contractedCapacityAc = details.contractedCapacityAc?.let { Power(it.watts, Power.Unit.W) },
        version = version,
        createdAt = createdAt.atOffset(ZoneOffset.UTC),
        updatedAt = updatedAt.atOffset(ZoneOffset.UTC),
    )
