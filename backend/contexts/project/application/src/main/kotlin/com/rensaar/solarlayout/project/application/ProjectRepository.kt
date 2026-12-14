package com.rensaar.solarlayout.project.application

import com.rensaar.solarlayout.application.Page
import com.rensaar.solarlayout.application.PageRequest
import com.rensaar.solarlayout.project.domain.Project
import com.rensaar.solarlayout.project.domain.ProjectId
import com.rensaar.solarlayout.sharedkernel.UserId

/** The projects of the tenant in scope (`@TenantId`). */
interface ProjectRepository {
    fun find(id: ProjectId): Project?

    /** 1 page of projects, newest first. */
    fun page(request: PageRequest): Page<Project>

    /** Stores a new project [by] a user. */
    fun add(
        project: Project,
        by: UserId,
    )

    /**
     * Stores [project]'s new details [by] a user and returns it at its next
     * version. Fails with [com.rensaar.solarlayout.application.StaleVersion]
     * when the stored project is no longer at [Project.version].
     */
    fun replace(
        project: Project,
        by: UserId,
    ): Project
}
