package com.rensaar.solarlayout.project.application

import com.rensaar.solarlayout.application.NotFound
import com.rensaar.solarlayout.application.Page
import com.rensaar.solarlayout.application.PageRequest
import com.rensaar.solarlayout.project.domain.Project
import com.rensaar.solarlayout.project.domain.ProjectId
import com.rensaar.solarlayout.sharedkernel.UserId

/** The states whose projects its users can list. A deleted project is in no list (A6). */
enum class ListedState {
    ACTIVE,
    ARCHIVED,
}

/** The projects of the tenant in scope (`@TenantId`). */
interface ProjectRepository {
    /** The project in any state, deleted included: a use case reads it with [existing]. */
    fun find(id: ProjectId): Project?

    /** 1 page of the projects in a [state], newest first. */
    fun page(
        state: ListedState,
        request: PageRequest,
    ): Page<Project>

    /** Stores a new project [by] a user. */
    fun add(
        project: Project,
        by: UserId,
    )

    /**
     * Stores what changed in [project] [by] a user and returns it at its next
     * version. Fails with [com.rensaar.solarlayout.application.StaleVersion]
     * when the stored project is no longer at [Project.version].
     */
    fun replace(
        project: Project,
        by: UserId,
    ): Project
}

/** The project that its users can find. A deleted one is not found, like one that never existed (A6). */
internal fun ProjectRepository.existing(id: ProjectId): Project =
    find(id)?.takeUnless { it.isDeleted } ?: throw NotFound("project $id")
