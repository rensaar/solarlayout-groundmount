package com.rensaar.solarlayout.project.domain

import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.TypedId
import com.rensaar.solarlayout.sharedkernel.TypedIdKind
import com.rensaar.solarlayout.sharedkernel.Violations
import java.time.Instant
import java.util.UUID

/** A project (architecture, "Core domain model"). */
@JvmInline
value class ProjectId(
    override val uuid: UUID,
) : TypedId {
    override fun toString(): String = format(this)

    companion object : TypedIdKind<ProjectId>("prj", ::ProjectId)
}

/**
 * What a person says about a project besides its contract, each value checked (ADR 030).
 * Build it with [of], which reports every broken rule at once.
 */
class ProjectDetails private constructor(
    val name: String,
    val description: String?,
    val notes: String?,
) {
    override fun equals(other: Any?) =
        other is ProjectDetails &&
            name == other.name &&
            description == other.description &&
            notes == other.notes

    override fun hashCode() = listOf(name, description, notes).hashCode()

    companion object {
        const val NAME_MAX = 120
        const val DESCRIPTION_MAX = 1_000
        const val NOTES_MAX = 10_000

        /**
         * Trims each text and stores an empty optional one as absent. Fails
         * with [com.rensaar.solarlayout.sharedkernel.InvalidInput] naming
         * each field that breaks a rule.
         */
        fun of(
            name: String,
            description: String? = null,
            notes: String? = null,
        ): ProjectDetails {
            val violations = Violations()
            val details =
                ProjectDetails(
                    name = violations.requiredText("name", name, NAME_MAX),
                    description = violations.optionalText("description", description, DESCRIPTION_MAX),
                    notes = violations.optionalText("notes", notes, NOTES_MAX),
                )
            violations.throwIfAny()
            return details
        }
    }
}

/** Where a project is in its life (ADR 046). Each state but the first knows [since] when. */
sealed interface ProjectState {
    /** People work in it. */
    data object Active : ProjectState

    /** Out of the main list and read only, until someone restores it. */
    data class Archived(
        val since: Instant,
    ) : ProjectState

    /** Not found by its users, for good. Its record is kept. */
    data class Deleted(
        val since: Instant,
    ) : ProjectState
}

/** Project [id] is archived, so it and its site do not change until it is restored. */
class ProjectArchived(
    id: ProjectId,
) : RuntimeException("$id is archived")

/** Project [id] is active, and only an archived project can be restored or deleted. */
class ProjectNotArchived(
    id: ProjectId,
) : RuntimeException("$id is not archived")

/**
 * A tenant's project. [version] counts its changes, those of its [state]
 * included: the API shows it as the ETag, and a change names the version it
 * was made from (ADR 031). [updatedAt] is the last change of its details or
 * its contract only (A10).
 */
data class Project(
    val id: ProjectId,
    val tenantId: TenantId,
    val details: ProjectDetails,
    val contract: Contract?,
    val state: ProjectState,
    val version: Long,
    val createdAt: Instant,
    val updatedAt: Instant,
) {
    val isDeleted get() = state is ProjectState.Deleted

    /** True when [expectedVersion] is this project's version: a change made from it may go ahead. */
    fun isAt(expectedVersion: Long) = version == expectedVersion

    /** The project with new [details] or a new [contract], changed [at] a time. The store sets the next version. */
    fun revise(
        details: ProjectDetails = this.details,
        contract: Contract? = this.contract,
        at: Instant,
    ): Project {
        requireActive()
        return if (details == this.details && contract == this.contract) {
            this
        } else {
            copy(details = details, contract = contract, updatedAt = at)
        }
    }

    fun archive(at: Instant): Project {
        requireActive()
        return copy(state = ProjectState.Archived(at))
    }

    fun restore(): Project {
        requireArchived()
        return copy(state = ProjectState.Active)
    }

    fun delete(at: Instant): Project {
        requireArchived()
        return copy(state = ProjectState.Deleted(at))
    }

    private fun requireActive() {
        requireNotDeleted()
        if (state is ProjectState.Archived) throw ProjectArchived(id)
    }

    private fun requireArchived() {
        requireNotDeleted()
        if (state is ProjectState.Active) throw ProjectNotArchived(id)
    }

    private fun requireNotDeleted() = check(!isDeleted) { "$id is deleted, and never changes" }

    companion object {
        /** A new project, active and at version 0. */
        fun create(
            id: ProjectId,
            tenantId: TenantId,
            details: ProjectDetails,
            contract: Contract?,
            at: Instant,
        ) = Project(id, tenantId, details, contract, ProjectState.Active, version = 0, createdAt = at, updatedAt = at)
    }
}
