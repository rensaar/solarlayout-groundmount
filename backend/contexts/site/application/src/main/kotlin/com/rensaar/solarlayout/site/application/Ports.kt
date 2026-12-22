package com.rensaar.solarlayout.site.application

import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.Page
import com.rensaar.solarlayout.application.PageRequest
import com.rensaar.solarlayout.application.StorageKey
import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.UserId
import com.rensaar.solarlayout.site.domain.Area
import com.rensaar.solarlayout.site.domain.DefaultSetback
import com.rensaar.solarlayout.site.domain.DraftShape
import com.rensaar.solarlayout.site.domain.ImportState
import com.rensaar.solarlayout.site.domain.ObstacleWord
import com.rensaar.solarlayout.site.domain.Position
import com.rensaar.solarlayout.site.domain.ProjectId
import com.rensaar.solarlayout.site.domain.RevisedSite
import com.rensaar.solarlayout.site.domain.Site
import com.rensaar.solarlayout.site.domain.SiteId
import com.rensaar.solarlayout.site.domain.SiteImport
import com.rensaar.solarlayout.site.domain.SiteImportId
import com.rensaar.solarlayout.site.domain.SiteRevision
import com.rensaar.solarlayout.site.domain.Source
import java.time.Instant
import java.time.ZoneId

/**
 * The projects of another context, which a site is for. Site asks before each
 * operation, and keeps no copy of the answer (A76).
 */
fun interface Projects {
    fun standingOf(
        actor: Actor,
        id: ProjectId,
    ): ProjectStanding
}

/** What a project lets Site do. */
enum class ProjectStanding {
    /** Active: its site can be read and changed. */
    CHANGEABLE,

    /** Archived: its site can be read. */
    READ_ONLY,

    /** Deleted, or never there. */
    NOT_FOUND,
}

/** The default setbacks that the system holds, the same for every tenant. */
fun interface DefaultSetbacks {
    fun all(): List<DefaultSetback>
}

/** The published word list, which says what a shape's name stands for; the same for every tenant (Q83). */
fun interface WordList {
    fun all(): List<ObstacleWord>
}

/**
 * The sites of the actor's tenant that are not removed: a removed one is not
 * found (ADR 049). A site and its new revision are stored together.
 */
interface SiteRepository {
    fun find(id: SiteId): Site?

    fun ofProject(projectId: ProjectId): Site?

    /** Adds a site with its revision 1. The store refuses a second site for a project (ADR 040). */
    fun add(
        revised: RevisedSite,
        by: UserId,
    )

    /** Stores a site's next revision. Fails with `StaleVersion` when the site changed since it was read. */
    fun revise(
        revised: RevisedSite,
        by: UserId,
    ): Site

    /** Stores a [removed] site. Fails with `StaleVersion` when the site changed since it was read. */
    fun remove(
        removed: Site,
        by: UserId,
    )
}

/** The site revisions of the actor's tenant, which never change (ADR 039). */
interface SiteRevisionRepository {
    fun find(
        siteId: SiteId,
        number: Int,
    ): SiteRevision?

    fun summary(
        siteId: SiteId,
        number: Int,
    ): SiteRevisionSummary?

    /** At most [limit] revisions, newest first, after revision [after] or from the newest. */
    fun page(
        siteId: SiteId,
        after: Int?,
        limit: Int,
    ): Page<SiteRevisionSummary>
}

/** A site revision without its plots and obstacles. */
data class SiteRevisionSummary(
    val number: Int,
    val centroid: Position,
    val timeZone: ZoneId,
    val area: Area,
    val perimeter: Length,
    val source: Source,
    val createdAt: Instant,
) {
    companion object {
        fun of(revision: SiteRevision) =
            SiteRevisionSummary(
                number = revision.number,
                centroid = revision.centroid,
                timeZone = revision.timeZone,
                area = revision.area,
                perimeter = revision.perimeter,
                source = revision.source,
                createdAt = revision.createdAt,
            )
    }
}

/** The site imports of the actor's tenant. */
interface SiteImportRepository {
    fun find(id: SiteImportId): SiteImport?

    /** The import without its shapes. */
    fun overview(id: SiteImportId): SiteImportOverview?

    /** A project's imports, or only those in 1 [state], newest first, without their shapes. */
    fun page(
        projectId: ProjectId,
        state: ImportState?,
        request: PageRequest,
    ): Page<SiteImportOverview>

    /** The project's draft, if it has 1. */
    fun inProgress(projectId: ProjectId): SiteImportId?

    /** At most [limit] shapes of an import in the file's order, after the 1 at [after] or from the first. */
    fun shapes(
        id: SiteImportId,
        after: Int?,
        limit: Int,
    ): Page<DraftShape>

    /**
     * Adds an import. [file] is where its original file is kept. The store
     * refuses a second draft for a project (ADR 043).
     */
    fun add(
        import: SiteImport,
        file: StorageKey?,
        by: UserId,
    )

    /** Stores a change. Fails with `StaleVersion` when the import changed since it was read. */
    fun replace(
        import: SiteImport,
        by: UserId,
    ): SiteImport

    /** Where an import's original file with this [checksum] is kept. */
    fun originalFile(checksum: String): StorageKey?
}

/** A site import without its shapes, as a list shows it. */
data class SiteImportOverview(
    val id: SiteImportId,
    val projectId: ProjectId,
    val siteId: SiteId?,
    val startedFrom: Int?,
    val state: ImportState,
    val source: Source,
    val version: Long,
    val createdAt: Instant,
    val updatedAt: Instant,
)
