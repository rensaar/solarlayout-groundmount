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
import com.rensaar.solarlayout.site.domain.DraftShape
import com.rensaar.solarlayout.site.domain.ImportProgress
import com.rensaar.solarlayout.site.domain.ImportState
import com.rensaar.solarlayout.site.domain.LandId
import com.rensaar.solarlayout.site.domain.MatchCandidates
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
import com.rensaar.solarlayout.site.domain.Source
import com.rensaar.solarlayout.site.domain.SplitPlot
import com.rensaar.solarlayout.site.domain.UploadedLand
import com.rensaar.solarlayout.site.domain.areaOfPlots
import com.rensaar.solarlayout.site.domain.matchCandidates
import com.rensaar.solarlayout.site.domain.nextRevision
import com.rensaar.solarlayout.site.domain.overlaps
import com.rensaar.solarlayout.site.domain.placesInside
import com.rensaar.solarlayout.site.domain.progress
import com.rensaar.solarlayout.site.domain.readiness
import com.rensaar.solarlayout.site.domain.reviewed
import com.rensaar.solarlayout.site.domain.splitPlots
import com.rensaar.solarlayout.site.domain.voltagesToCheck
import java.time.LocalDate

/**
 * A site import with what the review shows beside it: plots that share land,
 * plots that it splits, the lines to check, by place, what it [changes], its
 * [readiness], its [progress], the [areaOfPlots] and the number of the site's
 * [nextRevision], which confirming makes.
 * The changes are null for a project that had no site, as there is nothing to
 * compare with. The next revision is null once the import is closed, as it can
 * no longer make one. The [droppedObstacles] are how many obstacles added by
 * hand are not on the new land (Q88). After a change to a draft without a file, the
 * [changedFacts] are what it made different.
 */
data class ImportReview(
    val import: SiteImport,
    val overlaps: List<Overlap>,
    val splitPlots: List<SplitPlot>,
    val linesToCheck: Set<Int>,
    val changes: List<Change>?,
    val readiness: Readiness,
    val progress: ImportProgress?,
    val areaOfPlots: Area?,
    val nextRevision: Int?,
    val droppedObstacles: Int? = null,
    val changedFacts: ChangedFacts? = null,
)

/** This import with what its review shows, against its [basis]. */
internal fun SiteImport.review(basis: ReviewBasis): ImportReview {
    val reviewed = reviewed(basis.setbacks)
    return reviewed.import.reviewAs(basis, reviewed)
}

private fun SiteImport.reviewAs(
    basis: ReviewBasis,
    reviewed: ReviewedImport,
) = ImportReview(
    import = this,
    overlaps = overlaps(),
    splitPlots = basis.startedFrom?.let(::splitPlots).orEmpty(),
    linesToCheck = shapes.voltagesToCheck(basis.setbacks).keys,
    changes = basis.startedFrom?.let(reviewed::changesAgainst),
    readiness = readiness(basis),
    progress = progress(basis.site?.currentRevision, basis.suggestions),
    areaOfPlots = areaOfPlots(),
    nextRevision = if (isDraft) basis.site.nextRevision else null,
    droppedObstacles = reviewed.droppedObstacles?.size,
)

/** This import's readiness, against the site's current revision and the revision it started from. */
internal fun SiteImport.readiness(basis: ReviewBasis) =
    readiness(basis.site?.currentRevision, basis.startedFrom, basis.setbacks)

/**
 * Which shapes to show: those with the [blocker] and the [notice] of the
 * import's readiness, and those without a mark inside the plot at the place
 * [insidePlot] (Q71); or every shape.
 */
data class ShapeFilter(
    val blocker: ProblemKind? = null,
    val notice: NoticeKind? = null,
    val insidePlot: Int? = null,
) {
    /** The places of the [import]'s shapes that pass; null when every shape does. */
    internal fun placesPassing(
        import: SiteImport,
        readiness: () -> Readiness,
    ): Set<Int>? {
        val inReadiness = if (blocker == null && notice == null) null else readiness().shapesWith(blocker, notice)
        val inPlot = insidePlot?.let(import::placesInside)
        return listOfNotNull(inReadiness, inPlot).reduceOrNull(Set<Int>::intersect)
    }
}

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

/** 1 page of an import's shapes, in the file's order. */
class ListDraftShapes(
    gate: ProjectGate,
    private val stores: SiteStores,
    private val ports: CommonPorts,
) : SiteOperation<ListDraftShapes.Query, ListDraftShapes.Result>(gate, Effect.READS, {
        Subject.OfImport(it.importId)
    }) {
    /** The page after the shape at [after], or the first. */
    data class Query(
        val importId: SiteImportId,
        val after: Int?,
        val limit: Int,
        val filter: ShapeFilter = ShapeFilter(),
    )

    /** The [page], with the [facts] about the shapes on it. */
    data class Result(
        val page: Page<DraftShape>,
        val facts: ShapeFacts,
    )

    /** Reads the whole import, as the readiness that gives each shape its blockers and notices needs every shape. */
    override fun run(
        actor: Actor,
        command: Query,
    ): Result =
        ports.transactions.read {
            val (reviewed, basis) = stores.reviewedWithBasis(command.importId)
            val import = reviewed.import
            val readiness = import.readiness(basis)
            val places = command.filter.placesPassing(import) { readiness }
            val after = command.after ?: 0
            val page =
                Page.of(
                    import.shapes.filter { it.place > after && (places == null || it.place in places) },
                    command.limit,
                )
            Result(page, import.factsOf(page.items, basis, readiness))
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
) : SiteOperation<ListSiteChanges.Query, ListSiteChanges.Result>(gate, Effect.READS, {
        Subject.OfImport(it.importId)
    }) {
    /** Every change, or only those of 1 [kind]. */
    data class Query(
        val importId: SiteImportId,
        val kind: ChangeKind? = null,
    )

    /** The [changes] of the import at this [version]. */
    data class Result(
        val version: Long,
        val changes: List<Change>,
    )

    override fun run(
        actor: Actor,
        command: Query,
    ): Result {
        val (reviewed, basis) = ports.transactions.read { stores.reviewedWithBasis(command.importId) }
        val changes =
            basis.startedFrom?.let(reviewed::changesAgainst).orEmpty().filter {
                command.kind in
                    setOf(null, it.kind)
            }
        return Result(reviewed.import.version, changes)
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
) : SiteOperation<GetDraftFacts.Query, GetDraftFacts.Result>(gate, Effect.READS, { Subject.OfImport(it.importId) }) {
    data class Query(
        val importId: SiteImportId,
        val filter: ShapeFilter = ShapeFilter(),
    )

    /** The [import], with the [shapes] to show and the [facts] about them. */
    data class Result(
        val import: SiteImport,
        val shapes: List<DraftShape>,
        val facts: ShapeFacts,
    )

    override fun run(
        actor: Actor,
        command: Query,
    ): Result =
        ports.transactions.read {
            val (reviewed, basis) = stores.reviewedWithBasis(command.importId)
            val import = reviewed.import
            val readiness = import.readiness(basis)
            val places = command.filter.placesPassing(import) { readiness }
            val shapes = if (places == null) import.shapes else import.shapes.filter { it.place in places }
            Result(import, shapes, import.factsOf(shapes, basis, readiness))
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
) : SiteOperation<ListMatchCandidates.Query, MatchCandidates>(gate, Effect.READS, { Subject.OfImport(it.importId) }) {
    data class Query(
        val importId: SiteImportId,
        val id: LandId,
    )

    override fun run(
        actor: Actor,
        command: Query,
    ): MatchCandidates =
        ports.transactions.read {
            val import = stores.imports.find(command.importId) ?: throw NotFound("site import ${command.importId}")
            stores.startOf(import)?.let { import.matchCandidates(command.id, it) }
                ?: throw NotFound("plot or obstacle ${command.id}")
        }
}
