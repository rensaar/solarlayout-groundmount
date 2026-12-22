package com.rensaar.solarlayout.project.application

import com.rensaar.solarlayout.application.Page
import com.rensaar.solarlayout.application.PageRequest
import com.rensaar.solarlayout.application.StaleVersion
import com.rensaar.solarlayout.project.domain.Project
import com.rensaar.solarlayout.project.domain.ProjectId
import com.rensaar.solarlayout.project.domain.ProjectState
import com.rensaar.solarlayout.sharedkernel.UserId

/** Projects in memory, newest first by ID, with the version check the table's version column makes. */
class FakeProjects : ProjectRepository {
    val rows = mutableMapOf<ProjectId, Project>()

    override fun find(id: ProjectId) = rows[id]

    override fun page(
        state: ListedState,
        request: PageRequest,
    ): Page<Project> {
        val newestFirst =
            rows.values
                .filter { state == if (it.state is ProjectState.Archived) ListedState.ARCHIVED else ListedState.ACTIVE }
                .filter { !it.isDeleted }
                .sortedByDescending { it.id.uuid }
        val after = request.after?.let { cursor -> newestFirst.dropWhile { it.id.uuid >= cursor } } ?: newestFirst
        return Page.of(after.take(request.limit + 1), request.limit)
    }

    override fun add(
        project: Project,
        by: UserId,
    ) {
        rows[project.id] = project
    }

    override fun replace(
        project: Project,
        by: UserId,
    ): Project {
        val stored = checkNotNull(rows[project.id])
        if (stored.version != project.version) throw StaleVersion("project ${project.id}")
        return project.copy(version = project.version + 1).also { rows[project.id] = it }
    }
}
