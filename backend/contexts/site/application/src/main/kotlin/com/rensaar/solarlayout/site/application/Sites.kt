package com.rensaar.solarlayout.site.application

import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.DuplicateKey
import com.rensaar.solarlayout.application.NotFound
import com.rensaar.solarlayout.application.Page
import com.rensaar.solarlayout.application.PresignedDownload
import com.rensaar.solarlayout.site.domain.BuildableAreaPreview
import com.rensaar.solarlayout.site.domain.NewSites
import com.rensaar.solarlayout.site.domain.ObstacleId
import com.rensaar.solarlayout.site.domain.ProjectHasSite
import com.rensaar.solarlayout.site.domain.ProjectId
import com.rensaar.solarlayout.site.domain.SetbackRules
import com.rensaar.solarlayout.site.domain.Site
import com.rensaar.solarlayout.site.domain.SiteId
import com.rensaar.solarlayout.site.domain.SiteRevision
import com.rensaar.solarlayout.site.domain.VoltageToCheck
import com.rensaar.solarlayout.site.domain.voltagesToCheck

/** A site, with its current revision in short. */
data class SiteOverview(
    val site: Site,
    val current: SiteRevisionSummary,
)

/**
 * Confirms a draft: it makes the project's site at revision 1, or the site's
 * next revision. The import, the site and its revision change together or not
 * at all (ADR 039).
 */
class ConfirmSiteImport(
    gate: ProjectGate,
    private val stores: SiteStores,
    private val rules: SiteRules,
    private val ports: CommonPorts,
) : SiteOperation<DraftRef, SiteOverview>(gate, Effect.CHANGES, { Subject.OfImport(it.id) }) {
    override fun run(
        actor: Actor,
        command: DraftRef,
    ): SiteOverview {
        var project: ProjectId? = null
        return try {
            ports.transactions.write { confirm(actor, command) { project = it } }
        } catch (e: DuplicateKey) {
            // Another confirmation added the project's site first.
            throw project?.let(::ProjectHasSite)?.initCause(e) ?: e
        }
    }

    private fun confirm(
        actor: Actor,
        ref: DraftRef,
        addingSiteTo: (ProjectId) -> Unit,
    ): SiteOverview {
        val now = ports.clock.now()
        val draft = stores.imports.at(ref)
        val site = stores.sites.ofProject(draft.projectId)
        val (confirmed, land) = draft.confirm(site?.currentRevision, now)
        val stored = stores.imports.replace(confirmed, actor.userId)
        val overview =
            if (site == null) {
                addingSiteTo(draft.projectId)
                val newSites = NewSites(ports.ids, rules.timeZones)
                val added = newSites.add(actor.tenantId, draft.projectId, existing = null, land, now)
                stores.sites.add(added, actor.userId)
                SiteOverview(added.site, SiteRevisionSummary.of(added.revision))
            } else {
                val revised = site.revise(land, ports.ids, rules.timeZones, now)
                SiteOverview(stores.sites.revise(revised, actor.userId), SiteRevisionSummary.of(revised.revision))
            }
        val details = mapOf("siteId" to "${overview.site.id}", "revision" to "${overview.current.number}")
        ports.events.record(importEvent("confirmed", actor, stored, details))
        return overview
    }
}

/** A project's site. A project without 1 is not found. */
class GetProjectSite(
    gate: ProjectGate,
    private val stores: SiteStores,
    private val ports: CommonPorts,
) : SiteOperation<ProjectId, SiteOverview>(gate, Effect.READS, Subject::OfProject) {
    override fun run(
        actor: Actor,
        command: ProjectId,
    ): SiteOverview =
        ports.transactions.read {
            val site = stores.sites.ofProject(command) ?: throw NotFound("site of project $command")
            SiteOverview(site, checkNotNull(stores.revisions.summary(site.id, site.currentRevision)))
        }
}

/** 1 page of a site's revisions, newest first. */
class ListSiteRevisions(
    gate: ProjectGate,
    private val stores: SiteStores,
    private val ports: CommonPorts,
) : SiteOperation<ListSiteRevisions.Query, Page<SiteRevisionSummary>>(gate, Effect.READS, {
        Subject.OfSite(it.siteId)
    }) {
    /** The page after revision [after], or the newest. */
    data class Query(
        val siteId: SiteId,
        val after: Int?,
        val limit: Int,
    )

    override fun run(
        actor: Actor,
        command: Query,
    ): Page<SiteRevisionSummary> =
        ports.transactions.read {
            stores.sites.find(command.siteId) ?: throw NotFound("site ${command.siteId}")
            stores.revisions.page(command.siteId, command.after, command.limit)
        }
}

/** 1 revision with its land. */
class GetSiteRevision(
    gate: ProjectGate,
    private val stores: SiteStores,
    private val ports: CommonPorts,
) : SiteOperation<GetSiteRevision.Query, GetSiteRevision.Result>(gate, Effect.READS, { Subject.OfSite(it.siteId) }) {
    data class Query(
        val siteId: SiteId,
        val number: Int,
    )

    /** The revision, and the lines whose voltage to check, with the reason. */
    data class Result(
        val revision: SiteRevision,
        val voltagesToCheck: Map<ObstacleId, VoltageToCheck>,
    )

    override fun run(
        actor: Actor,
        command: Query,
    ): Result =
        ports.transactions.read {
            val revision = stores.revisions.find(command.siteId, command.number) ?: throw notFound(command)
            Result(revision, revision.voltagesToCheck(stores.setbackRules()))
        }

    private fun notFound(query: Query) = NotFound("revision ${query.number} of site ${query.siteId}")
}

/** The land left to build on in 1 revision, with the default setbacks as they are now. */
class GetBuildableAreaPreview(
    gate: ProjectGate,
    private val stores: SiteStores,
    private val ports: CommonPorts,
) : SiteOperation<GetBuildableAreaPreview.Query, GetBuildableAreaPreview.Result>(gate, Effect.READS, {
        Subject.OfSite(it.siteId)
    }) {
    data class Query(
        val siteId: SiteId,
        val number: Int,
    )

    /** The preview, and the lines whose voltage to check. */
    data class Result(
        val preview: BuildableAreaPreview,
        val linesToCheck: Set<ObstacleId>,
    )

    override fun run(
        actor: Actor,
        command: Query,
    ): Result {
        val (revision, rules) =
            ports.transactions.read {
                val revision =
                    stores.revisions.find(command.siteId, command.number)
                        ?: throw NotFound("revision ${command.number} of site ${command.siteId}")
                revision to stores.setbackRules()
            }
        return Result(BuildableAreaPreview.of(revision, rules), revision.voltagesToCheck(rules).keys)
    }
}

/** A download of the file that a revision came from, as it was uploaded. */
class GetOriginalFile(
    gate: ProjectGate,
    private val stores: SiteStores,
    private val files: LandFiles,
    private val ports: CommonPorts,
) : SiteOperation<GetOriginalFile.Query, PresignedDownload>(gate, Effect.READS, { Subject.OfSite(it.siteId) }) {
    data class Query(
        val siteId: SiteId,
        val number: Int,
    )

    override fun run(
        actor: Actor,
        command: Query,
    ): PresignedDownload {
        val (key, name) =
            ports.transactions.read {
                stores.revisions.summary(command.siteId, command.number)?.source?.file?.let { file ->
                    stores.imports.originalFile(file.checksum)?.to(file.name)
                }
            } ?: throw NotFound("original file of revision ${command.number} of site ${command.siteId}")
        return files.download(key, name)
    }
}
