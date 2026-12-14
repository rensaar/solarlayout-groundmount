package com.rensaar.solarlayout.project.domain

import com.rensaar.solarlayout.sharedkernel.Power
import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.TypedId
import com.rensaar.solarlayout.sharedkernel.TypedIdKind
import com.rensaar.solarlayout.sharedkernel.ViolationCode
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
 * What a person can change about a project, each value checked (ADR 030).
 * Build it with [of], which reports every broken rule at once.
 */
class ProjectDetails private constructor(
    val name: String,
    val description: String?,
    val notes: String?,
    /** The company that buys the plant's power, when known. */
    val offtaker: String?,
    /** The contracted AC capacity at the point of interconnection, when known. */
    val contractedCapacityAc: Power?,
) {
    override fun equals(other: Any?) =
        other is ProjectDetails &&
            name == other.name &&
            description == other.description &&
            notes == other.notes &&
            offtaker == other.offtaker &&
            contractedCapacityAc == other.contractedCapacityAc

    override fun hashCode() = listOf(name, description, notes, offtaker, contractedCapacityAc).hashCode()

    companion object {
        const val NAME_MAX = 120
        const val DESCRIPTION_MAX = 1_000
        const val NOTES_MAX = 10_000
        const val OFFTAKER_MAX = 200

        /**
         * Trims each text and stores an empty optional one as absent. Fails
         * with [com.rensaar.solarlayout.sharedkernel.InvalidInput] naming
         * each field that breaks a rule.
         */
        fun of(
            name: String,
            description: String? = null,
            notes: String? = null,
            contractedCapacityAc: Power? = null,
            offtaker: String? = null,
        ): ProjectDetails {
            val violations = Violations()
            val details =
                ProjectDetails(
                    name = violations.requiredText("name", name, NAME_MAX),
                    description = violations.optionalText("description", description, DESCRIPTION_MAX),
                    notes = violations.optionalText("notes", notes, NOTES_MAX),
                    offtaker = violations.optionalText("offtaker", offtaker, OFFTAKER_MAX),
                    contractedCapacityAc = contractedCapacityAc,
                )
            if (contractedCapacityAc != null && contractedCapacityAc.watts <= 0.0) {
                violations.add("contractedCapacityAc", ViolationCode.NOT_POSITIVE)
            }
            violations.throwIfAny()
            return details
        }
    }
}

/**
 * A tenant's project. [version] counts its changes: the API shows it as the
 * ETag, and a change names the version it was made from (ADR 031).
 */
data class Project(
    val id: ProjectId,
    val tenantId: TenantId,
    val details: ProjectDetails,
    val version: Long,
    val createdAt: Instant,
    val updatedAt: Instant,
) {
    /** True when [expectedVersion] is this project's version: a change made from it may go ahead. */
    fun isAt(expectedVersion: Long) = version == expectedVersion

    /** The project with new [details], changed [at] a time. The store sets the next version. */
    fun revise(
        details: ProjectDetails,
        at: Instant,
    ) = copy(details = details, updatedAt = at)

    companion object {
        /** A new project, at version 0. */
        fun create(
            id: ProjectId,
            tenantId: TenantId,
            details: ProjectDetails,
            at: Instant,
        ) = Project(id, tenantId, details, version = 0, createdAt = at, updatedAt = at)
    }
}
