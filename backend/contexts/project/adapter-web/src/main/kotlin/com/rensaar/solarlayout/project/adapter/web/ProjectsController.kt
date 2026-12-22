package com.rensaar.solarlayout.project.adapter.web

import com.rensaar.solarlayout.application.Page
import com.rensaar.solarlayout.application.PageRequest
import com.rensaar.solarlayout.project.adapter.web.api.Power
import com.rensaar.solarlayout.project.adapter.web.api.ProjectDetailsInput
import com.rensaar.solarlayout.project.adapter.web.api.ProjectInput
import com.rensaar.solarlayout.project.adapter.web.api.ProjectPage
import com.rensaar.solarlayout.project.adapter.web.api.ProjectState
import com.rensaar.solarlayout.project.adapter.web.api.ProjectsApi
import com.rensaar.solarlayout.project.application.CreateProject
import com.rensaar.solarlayout.project.application.ListProjects
import com.rensaar.solarlayout.project.application.ListedState
import com.rensaar.solarlayout.project.application.ProjectRef
import com.rensaar.solarlayout.project.application.ProjectUseCases
import com.rensaar.solarlayout.project.application.UpdateProjectContract
import com.rensaar.solarlayout.project.application.UpdateProjectDetails
import com.rensaar.solarlayout.project.domain.Contract
import com.rensaar.solarlayout.project.domain.ContractKind
import com.rensaar.solarlayout.project.domain.Project
import com.rensaar.solarlayout.project.domain.ProjectDetails
import com.rensaar.solarlayout.project.domain.ProjectId
import com.rensaar.solarlayout.project.domain.ProjectState.Archived
import com.rensaar.solarlayout.sharedkernel.Violations
import com.rensaar.solarlayout.web.CurrentActor
import com.rensaar.solarlayout.web.Cursors
import com.rensaar.solarlayout.web.ETags
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.util.UriComponentsBuilder
import java.net.URI
import java.time.ZoneOffset
import com.rensaar.solarlayout.project.adapter.web.api.Contract as ContractBody
import com.rensaar.solarlayout.project.adapter.web.api.ContractKind as ContractKindBody
import com.rensaar.solarlayout.project.adapter.web.api.Project as ProjectResponse
import com.rensaar.solarlayout.sharedkernel.Power as Watts

/**
 * The project endpoints (contracts/project.yaml). Each turns the request
 * into a use case's command and the result into the contract's shape; the
 * Idempotency-Key is the shared filter's (ADR 031).
 */
@RestController
class ProjectsController(
    private val useCases: ProjectUseCases,
) : ProjectsApi {
    override fun createProject(
        projectInput: ProjectInput,
        idempotencyKey: String?,
    ): ResponseEntity<ProjectResponse> {
        val project = useCases.create(CurrentActor.get(), projectInput.toCommand())
        return ResponseEntity
            .created(URI.create("/v1/projects/${project.id}"))
            .eTag(ETags.of(project.version))
            .body(project.toResponse())
    }

    override fun getProject(projectId: String) = useCases.get(CurrentActor.get(), ProjectId.parse(projectId)).answered()

    override fun listProjects(
        state: ProjectState?,
        cursor: String?,
        limit: Int,
    ): ResponseEntity<ProjectPage> {
        val listed = state ?: ProjectState.ACTIVE
        val query = ListProjects.Query(PageRequest(cursor?.let(Cursors::idIn), limit), listed.toListed())
        val page = useCases.list(CurrentActor.get(), query)
        return ResponseEntity.ok(
            ProjectPage(items = page.items.map { it.toResponse() }, next = page.next(listed, limit)),
        )
    }

    override fun updateProject(
        ifMatch: String,
        projectId: String,
        projectDetailsInput: ProjectDetailsInput,
    ): ResponseEntity<ProjectResponse> {
        val details = with(projectDetailsInput) { ProjectDetails.of(name, description, notes) }
        val command = UpdateProjectDetails.Command(refOf(projectId, ifMatch), details)
        return useCases.updateDetails(CurrentActor.get(), command).answered()
    }

    override fun updateProjectContract(
        ifMatch: String,
        projectId: String,
        contract: ContractBody,
    ): ResponseEntity<ProjectResponse> {
        val command = UpdateProjectContract.Command(refOf(projectId, ifMatch), contract.toContract())
        return useCases.updateContract(CurrentActor.get(), command).answered()
    }

    override fun archiveProject(
        ifMatch: String,
        projectId: String,
    ) = useCases.archive(CurrentActor.get(), refOf(projectId, ifMatch)).answered()

    override fun restoreProject(
        ifMatch: String,
        projectId: String,
    ) = useCases.restore(CurrentActor.get(), refOf(projectId, ifMatch)).answered()

    override fun deleteProject(
        ifMatch: String,
        projectId: String,
    ): ResponseEntity<Unit> {
        useCases.delete(CurrentActor.get(), refOf(projectId, ifMatch))
        return ResponseEntity.noContent().build()
    }
}

private fun refOf(
    projectId: String,
    ifMatch: String,
) = ProjectRef(ProjectId.parse(projectId), ETags.versionIn(ifMatch))

private fun Project.answered() = ResponseEntity.ok().eTag(ETags.of(version)).body(toResponse())

private fun Page<Project>.next(
    state: ProjectState,
    limit: Int,
): String? =
    items.lastOrNull()?.takeIf { hasMore }?.let { last ->
        UriComponentsBuilder
            .fromPath(ProjectsApi.PATH_LIST_PROJECTS)
            .queryParam("state", state.value)
            .queryParam("limit", limit)
            .queryParam("cursor", Cursors.of(last.id.uuid))
            .toUriString()
    }

/** The new project, or every broken rule of its details and its contract at once. */
private fun ProjectInput.toCommand(): CreateProject.Command {
    val violations = Violations()
    val details = violations.of { ProjectDetails.of(name, description, notes) }
    val agreed = violations.of("contract") { contract?.toContract() }
    violations.throwIfAny()
    return CreateProject.Command(checkNotNull(details), agreed)
}

private fun ContractBody.toContract() =
    Contract.of(kind?.let { ContractKind.valueOf(it.name) }, capacityAc?.let { Watts(it.`value`) })

private fun ProjectState.toListed() =
    when (this) {
        ProjectState.ACTIVE -> ListedState.ACTIVE
        ProjectState.ARCHIVED -> ListedState.ARCHIVED
    }

private fun Project.toResponse(): ProjectResponse {
    val archived = state as? Archived
    return ProjectResponse(
        id = id.toString(),
        name = details.name,
        description = details.description,
        notes = details.notes,
        contract = contract?.toResponse(),
        state = if (archived == null) ProjectState.ACTIVE else ProjectState.ARCHIVED,
        archivedAt = archived?.since?.atOffset(ZoneOffset.UTC),
        version = version,
        createdAt = createdAt.atOffset(ZoneOffset.UTC),
        updatedAt = updatedAt.atOffset(ZoneOffset.UTC),
    )
}

private fun Contract.toResponse() =
    ContractBody(
        kind = kind?.let { ContractKindBody.valueOf(it.name) },
        capacityAc = capacityAc?.let { Power(it.watts, Power.Unit.W) },
    )
