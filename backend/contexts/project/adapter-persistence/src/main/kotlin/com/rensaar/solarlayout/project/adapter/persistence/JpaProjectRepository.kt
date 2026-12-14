package com.rensaar.solarlayout.project.adapter.persistence

import com.rensaar.solarlayout.application.Page
import com.rensaar.solarlayout.application.PageRequest
import com.rensaar.solarlayout.application.StaleVersion
import com.rensaar.solarlayout.persistence.Stamp
import com.rensaar.solarlayout.project.application.ProjectRepository
import com.rensaar.solarlayout.project.domain.Project
import com.rensaar.solarlayout.project.domain.ProjectDetails
import com.rensaar.solarlayout.project.domain.ProjectId
import com.rensaar.solarlayout.sharedkernel.Power
import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.UserId
import org.springframework.data.domain.Limit
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.stereotype.Repository
import java.util.UUID

interface ProjectRows : JpaRepository<ProjectEntity, UUID> {
    fun findAllByOrderByIdDesc(limit: Limit): List<ProjectEntity>

    fun findByIdLessThanOrderByIdDesc(
        id: UUID,
        limit: Limit,
    ): List<ProjectEntity>
}

@Repository
class JpaProjectRepository(
    private val rows: ProjectRows,
) : ProjectRepository {
    override fun find(id: ProjectId) = rows.findById(id.uuid).orElse(null)?.toDomain()

    override fun page(request: PageRequest): Page<Project> {
        // 1 row more than the page: it only says whether more follow.
        val limit = Limit.of(request.limit + 1)
        val rows =
            request.after?.let { rows.findByIdLessThanOrderByIdDesc(it, limit) } ?: rows.findAllByOrderByIdDesc(limit)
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
            ),
        )
    }

    override fun replace(
        project: Project,
        by: UserId,
    ): Project {
        val row = rows.findById(project.id.uuid).orElseThrow { StaleVersion("project ${project.id} is gone") }
        if (row.version != project.version) throw StaleVersion("project ${project.id} is at ${row.version}")
        row.details = project.details.toColumns()
        row.stamp.updatedAt = project.updatedAt
        row.stamp.updatedBy = by.uuid
        return rows.saveAndFlush(row).toDomain()
    }

    private fun ProjectEntity.toDomain() =
        Project(
            id = ProjectId(id),
            tenantId = TenantId(tenantId),
            details =
                with(details) {
                    ProjectDetails.of(name, description, notes, contractedCapacityAcWatts?.let(::Power), offtaker)
                },
            version = checkNotNull(version) { "A stored project has no version" },
            createdAt = stamp.createdAt,
            updatedAt = stamp.updatedAt,
        )

    private fun ProjectDetails.toColumns() =
        ProjectDetailsColumns(name, description, notes, offtaker, contractedCapacityAc?.watts)
}
