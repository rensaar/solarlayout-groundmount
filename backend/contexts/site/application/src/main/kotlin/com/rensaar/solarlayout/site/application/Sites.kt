package com.rensaar.solarlayout.site.application

import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.DuplicateKey
import com.rensaar.solarlayout.application.EventTarget
import com.rensaar.solarlayout.application.NotFound
import com.rensaar.solarlayout.application.PresignedDownload
import com.rensaar.solarlayout.application.RecordedEvent
import com.rensaar.solarlayout.application.StaleVersion
import com.rensaar.solarlayout.site.domain.BuildableAreaPreview
import com.rensaar.solarlayout.site.domain.NewSites
import com.rensaar.solarlayout.site.domain.ObstacleId
import com.rensaar.solarlayout.site.domain.ProjectHasSite
import com.rensaar.solarlayout.site.domain.ProjectId
import com.rensaar.solarlayout.site.domain.SetbackRules
import com.rensaar.solarlayout.site.domain.Site
import com.rensaar.solarlayout.site.domain.SiteId
import com.rensaar.solarlayout.site.domain.SiteImport
import com.rensaar.solarlayout.site.domain.SiteImportId
import com.rensaar.solarlayout.site.domain.SiteRevision
import com.rensaar.solarlayout.site.domain.VoltageToCheck
import com.rensaar.solarlayout.site.domain.buildableAreaPreview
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
        // Read before the draft: a query after it costs far more (ReviewBasis).
        val setbacks = stores.setbackRules()
        val overview = stores.imports.overview(ref.id) ?: throw NotFound("site import ${ref.id}")
        val project = overview.projectId
        val startedFrom = stores.startOf(overview)
        val site = stores.sites.ofProject(project)
        val draft = stores.imports.at(ref)
        val (confirmed, land) = draft.confirm(site?.currentRevision, startedFrom, setbacks, stores.areaLimit, now)
        val stored = stores.imports.replace(confirmed, actor.userId)
        val saved =
            if (site == null) {
                addingSiteTo(project)
                val newSites = NewSites(ports.ids, rules.timeZones)
                val added = newSites.add(actor.tenantId, project, existing = null, land, now)
                stores.sites.add(added, actor.userId)
                SiteOverview(added.site, SiteRevisionSummary.of(added.revision))
            } else {
                val revised = site.revise(land, ports.ids, rules.timeZones, now)
                SiteOverview(stores.sites.revise(revised, actor.userId), SiteRevisionSummary.of(revised.revision))
            }
        val details = mapOf("siteId" to "${saved.site.id}", "revision" to "${saved.current.number}")
        ports.events.record(importEvent("confirmed", actor, stored, details))
        return saved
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

/**
 * Removes a site and discards its project's open draft, together or not at
 * all (ADR 049). Its revisions are kept. The project then has no site.
 */
class RemoveSite(
    gate: ProjectGate,
    private val stores: SiteStores,
    private val ports: CommonPorts,
) : SiteOperation<RemoveSite.Command, Unit>(gate, Effect.CHANGES, { Subject.OfSite(it.siteId) }) {
    /** The site at the [version] that the person saw, and the draft that they were [toldOf], if any. */
    data class Command(
        val siteId: SiteId,
        val version: Long,
        val toldOf: SiteImportId?,
    )

    override fun run(
        actor: Actor,
        command: Command,
    ) = ports.transactions.write {
        val now = ports.clock.now()
        val site = stores.sites.find(command.siteId) ?: throw NotFound("${command.siteId}")
        if (site.version != command.version) throw StaleVersion("${site.id} is at ${site.version}")
        val draft = stores.imports.inProgress(site.projectId)?.let(stores.imports::find)
        val removed = site.remove(draft?.id, command.toldOf, now)
        // The draft first, as in a confirmation: of 2 at the same moment, the second waits here and is then refused.
        if (draft != null) {
            val discarded = stores.imports.replace(draft.discard(now), actor.userId)
            ports.events.record(importEvent("discarded", actor, discarded))
        }
        stores.sites.remove(removed, actor.userId)
        ports.events.record(
            RecordedEvent(
                action = "site.removed",
                tenantId = removed.tenantId,
                actorId = actor.userId,
                target = EventTarget("site", "${removed.id}"),
                occurredAt = now,
                details = mapOf("projectId" to "${removed.projectId}", "revision" to "${removed.currentRevision}"),
            ),
        )
    }
}

/** A site's revisions, newest first, without their land. */
class ListSiteRevisions(
    gate: ProjectGate,
    private val stores: SiteStores,
    private val ports: CommonPorts,
) : SiteOperation<SiteId, List<SiteRevisionSummary>>(gate, Effect.READS, Subject::OfSite) {
    override fun run(
        actor: Actor,
        command: SiteId,
    ): List<SiteRevisionSummary> =
        ports.transactions.read {
            stores.sites.find(command) ?: throw NotFound("site $command")
            stores.revisions.summaries(command)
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

    /** The revision, the lines whose voltage to check, with the reason, and the rules that give each setback. */
    data class Result(
        val revision: SiteRevision,
        val voltagesToCheck: Map<ObstacleId, VoltageToCheck>,
        val setbacks: SetbackRules,
    )

    override fun run(
        actor: Actor,
        command: Query,
    ): Result =
        ports.transactions.read {
            val revision = stores.revisions.find(command.siteId, command.number) ?: throw notFound(command)
            val setbacks = stores.setbackRules()
            Result(revision, revision.voltagesToCheck(setbacks), setbacks)
        }

    private fun notFound(query: Query) = NotFound("revision ${query.number} of site ${query.siteId}")
}

/** The land left to build on in 1 revision, with the site's setbacks as they are now. */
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

/** The land left to build on in a draft, as it would be saved now (Q120, Q121). */
class GetDraftBuildableAreaPreview(
    gate: ProjectGate,
    private val stores: SiteStores,
    private val ports: CommonPorts,
) : SiteOperation<SiteImportId, GetDraftBuildableAreaPreview.Result>(gate, Effect.READS, Subject::OfImport) {
    /** The preview, and the [version] of the draft that it is of. */
    data class Result(
        val version: Long,
        val preview: BuildableAreaPreview,
    )

    override fun run(
        actor: Actor,
        command: SiteImportId,
    ): Result {
        val read =
            ports.transactions.read {
                // Read before the draft: a query after it costs far more (ReviewBasis).
                val setbacks = stores.setbackRules()
                val overview = stores.imports.overview(command) ?: throw NotFound("site import $command")
                val startedFrom = stores.startOf(overview)
                val site = stores.sites.ofProject(overview.projectId)
                val draft = stores.imports.find(command) ?: throw NotFound("site import $command")
                Basis(draft, site?.currentRevision, startedFrom, setbacks)
            }
        // It can take seconds, so it holds no transaction.
        return Result(read.draft.version, read.preview())
    }

    private fun Basis.preview() = draft.buildableAreaPreview(currentRevision, startedFrom, setbacks, stores.areaLimit)

    private class Basis(
        val draft: SiteImport,
        val currentRevision: Int?,
        val startedFrom: SiteRevision?,
        val setbacks: SetbackRules,
    )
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
