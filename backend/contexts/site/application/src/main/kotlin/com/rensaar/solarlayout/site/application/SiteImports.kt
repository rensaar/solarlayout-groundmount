package com.rensaar.solarlayout.site.application

import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.DuplicateKey
import com.rensaar.solarlayout.application.NotFound
import com.rensaar.solarlayout.application.Page
import com.rensaar.solarlayout.application.PageRequest
import com.rensaar.solarlayout.application.StorageKey
import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.ViolationCode
import com.rensaar.solarlayout.sharedkernel.Violations
import com.rensaar.solarlayout.site.domain.Area
import com.rensaar.solarlayout.site.domain.Change
import com.rensaar.solarlayout.site.domain.ChangeInProgress
import com.rensaar.solarlayout.site.domain.ChangeKind
import com.rensaar.solarlayout.site.domain.ChangedSetback
import com.rensaar.solarlayout.site.domain.DraftShape
import com.rensaar.solarlayout.site.domain.ImportProgress
import com.rensaar.solarlayout.site.domain.ImportState
import com.rensaar.solarlayout.site.domain.LandId
import com.rensaar.solarlayout.site.domain.MatchCandidate
import com.rensaar.solarlayout.site.domain.NewImports
import com.rensaar.solarlayout.site.domain.NoticeKind
import com.rensaar.solarlayout.site.domain.Overlap
import com.rensaar.solarlayout.site.domain.ProblemKind
import com.rensaar.solarlayout.site.domain.ProjectId
import com.rensaar.solarlayout.site.domain.ProjectToChange
import com.rensaar.solarlayout.site.domain.Readiness
import com.rensaar.solarlayout.site.domain.ReviewedImport
import com.rensaar.solarlayout.site.domain.SiteImport
import com.rensaar.solarlayout.site.domain.SiteImportId
import com.rensaar.solarlayout.site.domain.SiteRevision
import com.rensaar.solarlayout.site.domain.SiteSetback
import com.rensaar.solarlayout.site.domain.Source
import com.rensaar.solarlayout.site.domain.UploadedLand
import com.rensaar.solarlayout.site.domain.areaOfPlots
import com.rensaar.solarlayout.site.domain.changedPlotSetback
import com.rensaar.solarlayout.site.domain.isPlotSetbackToCheck
import com.rensaar.solarlayout.site.domain.matchCandidates
import com.rensaar.solarlayout.site.domain.plotSetback
import com.rensaar.solarlayout.site.domain.progress
import com.rensaar.solarlayout.site.domain.readiness
import com.rensaar.solarlayout.site.domain.reviewed
import com.rensaar.solarlayout.site.domain.voltagesToCheck
import java.time.LocalDate

/**
 * A site import with what the review shows beside it: plots that share land,
 * the lines to check, by place, what it [changes], its [readiness], its
 * [progress] and the [areaOfPlots].
 * The changes are null for a project that had no site, as there is nothing to
 * compare with. The [droppedObstacles] are how many obstacles added by
 * hand are not on the new land (Q88). After a change to a draft without a file, the
 * [changedFacts] are what it made different. The [plotSetback] is that of the
 * site for all its plots, [plotSetbackToCheck] says whether the user
 * should check it, and [changedPlotSetback] how the import changes it.
 */
data class ImportReview(
    val import: SiteImport,
    val overlaps: List<Overlap>,
    val linesToCheck: Set<Int>,
    val changes: List<Change>?,
    val readiness: Readiness,
    val progress: ImportProgress?,
    val areaOfPlots: Area?,
    val plotSetback: SiteSetback,
    val plotSetbackToCheck: Boolean,
    val changedPlotSetback: ChangedSetback? = null,
    val droppedObstacles: Int? = null,
    val changedFacts: ChangedFacts? = null,
)

/** This import with what its review shows, against its [basis]. */
internal fun SiteImport.review(basis: ReviewBasis): ImportReview = reviewed(basis).review(basis)

internal fun ReviewedImport.review(basis: ReviewBasis) =
    ImportReview(
        import = import,
        overlaps = overlaps,
        linesToCheck = import.shapes.voltagesToCheck(basis.setbacks).keys,
        changes = basis.startedFrom?.let(::changesAgainst),
        readiness = readiness(basis),
        progress = progress(basis.site?.currentRevision, basis.suggestions, basis.limit),
        areaOfPlots = import.areaOfPlots(),
        plotSetback = import.plotSetback(basis.setbacks),
        plotSetbackToCheck = import.isPlotSetbackToCheck(basis.startedFrom, basis.setbacks),
        changedPlotSetback = basis.startedFrom?.let { import.changedPlotSetback(it, basis.setbacks) },
        droppedObstacles = droppedObstacles?.size,
    )

/** This import as the user reviews it, against its [basis]. */
internal fun SiteImport.reviewed(basis: ReviewBasis): ReviewedImport = reviewed(basis.setbacks, basis.startedFrom)

/** This import's readiness, against the site's current revision and the revision it started from. */
internal fun ReviewedImport.readiness(basis: ReviewBasis) =
    readiness(basis.site?.currentRevision, basis.startedFrom, basis.setbacks, basis.limit)

/**
 * Starts a draft in 1 transaction. When another request started 1 for the
 * [project] at the same moment, the refusal names that draft, as it does when
 * the draft was there before (ADR 043).
 */
private fun SiteStores.starting(
    actor: Actor,
    project: ProjectId,
    ports: CommonPorts,
    start: (ProjectToChange) -> ImportReview,
): ImportReview =
    try {
        ports.transactions.write { start(ProjectToChange(actor.tenantId, project, imports.inProgress(project))) }
    } catch (e: DuplicateKey) {
        val first = ports.transactions.read { imports.inProgress(project) }
        throw first?.let(::ChangeInProgress)?.initCause(e) ?: e
    }

/** Starts a draft from an uploaded land file, for a project with or without a site. */
class StartImportFromFile(
    gate: ProjectGate,
    private val stores: SiteStores,
    private val files: LandFiles,
    private val rules: SiteRules,
    private val ports: CommonPorts,
) : SiteOperation<StartImportFromFile.Command, ImportReview>(gate, Effect.CHANGES, {
        Subject.OfProject(it.projectId)
    }) {
    /** The upload at [key], which the person calls [fileName], with what they know of its survey. */
    data class Command(
        val projectId: ProjectId,
        val key: String,
        val fileName: String,
        val accuracy: Length? = null,
        val surveyDate: LocalDate? = null,
    )

    override fun run(
        actor: Actor,
        command: Command,
    ): ImportReview {
        val (key, name) = checked(command)
        val uploaded = files.read(actor, key, name)
        return stores.starting(actor, command.projectId, ports) { project ->
            val now = ports.clock.now()
            val source =
                Source(
                    date = now,
                    addedBy = actor.userId,
                    file = uploaded.file,
                    coordinateSystem = uploaded.contents.coordinateSystem,
                    accuracy = command.accuracy,
                    surveyDate = command.surveyDate,
                )
            val land = UploadedLand(uploaded.contents.shapes, uploaded.contents.notShown, source)
            val basis = stores.basisOfNew(command.projectId)
            val import =
                NewImports(ports.ids, rules.names)
                    .fromFile(project, land, basis.startedFrom, basis.suggestions, now)
            stores.imports.add(import, key, actor.userId)
            ports.events.record(importEvent("started", actor, import))
            import.review(basis)
        }
    }

    private fun checked(command: Command): Pair<StorageKey, String> {
        val v = Violations()
        val name = v.requiredText("fileName", command.fileName, FILE_NAME_MAX)
        val key = runCatching { StorageKey(command.key) }.onFailure { v.add("key", ViolationCode.INVALID) }
        if (command.accuracy != null && command.accuracy.metres <= 0) v.add("accuracy", ViolationCode.NOT_POSITIVE)
        v.throwIfAny()
        return key.getOrThrow() to name
    }
}

/**
 * Starts a draft from the current revision of a project's site, without a
 * file, to change names, facts and obstacles. A project without a site is not found.
 */
class StartImportFromCurrentRevision(
    gate: ProjectGate,
    private val stores: SiteStores,
    private val rules: SiteRules,
    private val ports: CommonPorts,
) : SiteOperation<ProjectId, ImportReview>(gate, Effect.CHANGES, Subject::OfProject) {
    override fun run(
        actor: Actor,
        command: ProjectId,
    ): ImportReview =
        stores.starting(actor, command, ports) { project ->
            val basis = stores.basisOfNew(command)
            val current = basis.startedFrom ?: throw NotFound("site of project $command")
            val import =
                NewImports(ports.ids, rules.names)
                    .fromCurrentRevision(project, current, actor.userId, ports.clock.now())
            stores.imports.add(import, file = null, actor.userId)
            ports.events.record(importEvent("started", actor, import))
            import.review(basis)
        }
}

/** 1 page of a project's draft and its confirmed and discarded imports, or only those in 1 state, newest first. */
class ListSiteImports(
    gate: ProjectGate,
    private val stores: SiteStores,
    private val ports: CommonPorts,
) : SiteOperation<ListSiteImports.Query, Page<SiteImportOverview>>(gate, Effect.READS, {
        Subject.OfProject(it.projectId)
    }) {
    data class Query(
        val projectId: ProjectId,
        val page: PageRequest,
        val state: ImportState? = null,
    )

    override fun run(
        actor: Actor,
        command: Query,
    ): Page<SiteImportOverview> =
        ports.transactions.read {
            stores.imports.page(command.projectId, command.state, command.page)
        }
}

/** 1 import, with what its review shows. */
class GetSiteImport(
    gate: ProjectGate,
    private val stores: SiteStores,
    private val ports: CommonPorts,
) : SiteOperation<SiteImportId, ImportReview>(gate, Effect.READS, Subject::OfImport) {
    override fun run(
        actor: Actor,
        command: SiteImportId,
    ): ImportReview =
        ports.transactions.read {
            val (import, basis) = stores.importWithBasis(command)
            import.review(basis)
        }
}

/**
 * What confirming an import does to each plot and obstacle: first those of the
 * revision it started from, then the added ones.
 */
class ListSiteChanges(
    gate: ProjectGate,
    private val stores: SiteStores,
    private val ports: CommonPorts,
) : SiteOperation<SiteImportId, ListSiteChanges.Result>(gate, Effect.READS, Subject::OfImport) {
    /** The [changes] of the import at this [version]. */
    data class Result(
        val version: Long,
        val changes: List<Change>,
    )

    override fun run(
        actor: Actor,
        command: SiteImportId,
    ): Result {
        val (reviewed, basis) = ports.transactions.read { stores.reviewedWithBasis(command) }
        return Result(reviewed.import.version, reviewed.changesAgainst(basis.startedFrom))
    }
}

/**
 * The shapes that an import started with, for a map to draw. Their uploaded
 * geometry never changes; a joined plot and an obstacle that was drawn in the
 * draft come with the facts ([GetDraftFacts]).
 */
class GetDraftGeometry(
    gate: ProjectGate,
    private val stores: SiteStores,
    private val ports: CommonPorts,
) : SiteOperation<SiteImportId, List<DraftShape>>(gate, Effect.READS, Subject::OfImport) {
    override fun run(
        actor: Actor,
        command: SiteImportId,
    ): List<DraftShape> {
        val import = ports.transactions.read { stores.imports.find(command) } ?: throw NotFound("site import $command")
        return import.shapes.filter { it.wasThereAtStart }
    }
}

/** The facts of every shape of an import at once, which a change to the import may change. */
class GetDraftFacts(
    gate: ProjectGate,
    private val stores: SiteStores,
    private val ports: CommonPorts,
) : SiteOperation<SiteImportId, GetDraftFacts.Result>(gate, Effect.READS, Subject::OfImport) {
    /** The [import], with the [facts] about its shapes. */
    data class Result(
        val import: SiteImport,
        val facts: ShapeFacts,
    )

    override fun run(
        actor: Actor,
        command: SiteImportId,
    ): Result =
        ports.transactions.read {
            val (reviewed, basis) = stores.reviewedWithBasis(command)
            val import = reviewed.import
            Result(import, import.factsOf(import.shapes, basis, reviewed.readiness(basis)))
        }
}

/**
 * The shapes of a draft that the user can choose as a plot or obstacle of
 * the revision it started from, each with how much of it they cover or how
 * far they lie from it. A plot
 * or obstacle that the revision does not have is not found.
 */
class ListMatchCandidates(
    gate: ProjectGate,
    private val stores: SiteStores,
    private val ports: CommonPorts,
) : SiteOperation<ListMatchCandidates.Query, List<MatchCandidate>>(gate, Effect.READS, {
        Subject.OfImport(it.importId)
    }) {
    data class Query(
        val importId: SiteImportId,
        val id: LandId,
    )

    override fun run(
        actor: Actor,
        command: Query,
    ): List<MatchCandidate> =
        ports.transactions.read {
            val import = stores.imports.find(command.importId) ?: throw NotFound("site import ${command.importId}")
            stores.startOf(import)?.let { import.matchCandidates(command.id, it) }
                ?: throw NotFound("plot or obstacle ${command.id}")
        }
}
