package com.rensaar.solarlayout.project.adapter.persistence

import com.rensaar.solarlayout.application.Page
import com.rensaar.solarlayout.application.PageRequest
import com.rensaar.solarlayout.application.StaleVersion
import com.rensaar.solarlayout.persistence.Stamp
import com.rensaar.solarlayout.project.application.ListedState
import com.rensaar.solarlayout.project.application.ProjectRepository
import com.rensaar.solarlayout.project.domain.Contract
import com.rensaar.solarlayout.project.domain.Project
import com.rensaar.solarlayout.project.domain.ProjectDetails
import com.rensaar.solarlayout.project.domain.ProjectId
import com.rensaar.solarlayout.project.domain.ProjectState
import com.rensaar.solarlayout.sharedkernel.Power
import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.UserId
import org.springframework.data.domain.Limit
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.stereotype.Repository
import java.util.UUID

interface ProjectRows : JpaRepository<ProjectEntity, UUID> {
    fun findByStateNameOrderByIdDesc(
        state: StateName,
        limit: Limit,
    ): List<ProjectEntity>

    fun findByStateNameAndIdLessThanOrderByIdDesc(
        state: StateName,
        id: UUID,
        limit: Limit,
    ): List<ProjectEntity>
}

@Repository
class JpaProjectRepository(
    private val rows: ProjectRows,
) : ProjectRepository {
    override fun find(id: ProjectId) = rows.findById(id.uuid).orElse(null)?.toDomain()

    override fun page(
        state: ListedState,
        request: PageRequest,
    ): Page<Project> {
        val name = state.toName()
        // 1 row more than the page: it only says whether more follow.
        val limit = Limit.of(request.limit + 1)
        val rows =
            request.after?.let { rows.findByStateNameAndIdLessThanOrderByIdDesc(name, it, limit) }
                ?: rows.findByStateNameOrderByIdDesc(name, limit)
        return Page.of(rows.map { it.toDomain() }, request.limit)
    }

    override fun add(
        project: Project,
        by: UserId,
    ) {
        rows.save(
            ProjectEntity(
                id = project.id.uuid,
                tenantId = project.tenantId.uuid,
                details = project.details.toColumns(),
                version = null,
                stamp = Stamp.created(project.createdAt, by),
            ).also {
                it.contract = project.contract?.toColumns()
                it.state = project.state.toColumns()
            },
        )
    }

    override fun replace(
        project: Project,
        by: UserId,
    ): Project {
        val row = rows.findById(project.id.uuid).orElseThrow { StaleVersion("project ${project.id} is gone") }
        if (row.version != project.version) throw StaleVersion("project ${project.id} is at ${row.version}")
        row.details = project.details.toColumns()
        row.contract = project.contract?.toColumns()
        row.state = project.state.toColumns()
        // Archiving and restoring do not move the last change (A10), so its author stays too.
        if (row.stamp.updatedAt != project.updatedAt) {
            row.stamp.updatedAt = project.updatedAt
            row.stamp.updatedBy = by.uuid
        }
        return rows.saveAndFlush(row).toDomain()
    }

    private fun ProjectEntity.toDomain() =
        Project(
            id = ProjectId(id),
            tenantId = TenantId(tenantId),
            details = with(details) { ProjectDetails.of(name, description, notes) },
            contract = contract?.let { Contract.of(it.kind, it.capacityAcWatts?.let(::Power)) },
            state = state.toDomain(),
            version = checkNotNull(version) { "A stored project has no version" },
            createdAt = stamp.createdAt,
            updatedAt = stamp.updatedAt,
        )

    private fun ProjectDetails.toColumns() = ProjectDetailsColumns(name, description, notes)

    private fun Contract.toColumns() = ContractColumns(kind, capacityAc?.watts)

    private fun ListedState.toName() =
        when (this) {
            ListedState.ACTIVE -> StateName.ACTIVE
            ListedState.ARCHIVED -> StateName.ARCHIVED
        }

    private fun ProjectState.toColumns() =
        when (this) {
            ProjectState.Active -> StateColumns(StateName.ACTIVE, null)
            is ProjectState.Archived -> StateColumns(StateName.ARCHIVED, since)
            is ProjectState.Deleted -> StateColumns(StateName.DELETED, since)
        }

    private fun StateColumns.toDomain(): ProjectState =
        when (name) {
            StateName.ACTIVE -> ProjectState.Active
            StateName.ARCHIVED -> ProjectState.Archived(checkNotNull(since) { "Archived without a date" })
            StateName.DELETED -> ProjectState.Deleted(checkNotNull(since) { "Deleted without a date" })
        }
}
