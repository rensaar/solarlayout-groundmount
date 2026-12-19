package com.rensaar.solarlayout.site.application

import com.rensaar.solarlayout.application.Access
import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.DuplicateKey
import com.rensaar.solarlayout.application.NotFound
import com.rensaar.solarlayout.application.Page
import com.rensaar.solarlayout.application.PageRequest
import com.rensaar.solarlayout.application.StorageKey
import com.rensaar.solarlayout.application.UseCase
import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.sharedkernel.ViolationCode
import com.rensaar.solarlayout.sharedkernel.Violations
import com.rensaar.solarlayout.site.domain.Change
import com.rensaar.solarlayout.site.domain.ChangeInProgress
import com.rensaar.solarlayout.site.domain.ChangeKind
import com.rensaar.solarlayout.site.domain.DraftShape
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
import com.rensaar.solarlayout.site.domain.SiteImport
import com.rensaar.solarlayout.site.domain.SiteImportId
import com.rensaar.solarlayout.site.domain.SiteRevision
import com.rensaar.solarlayout.site.domain.Source
import com.rensaar.solarlayout.site.domain.SplitPlot
import com.rensaar.solarlayout.site.domain.UploadedLand
import com.rensaar.solarlayout.site.domain.VoltageToCheck
import com.rensaar.solarlayout.site.domain.canJoin
import com.rensaar.solarlayout.site.domain.closingLengths
import com.rensaar.solarlayout.site.domain.matchCandidates
import com.rensaar.solarlayout.site.domain.matchDistances
import com.rensaar.solarlayout.site.domain.matchOverlaps
import com.rensaar.solarlayout.site.domain.nextRevision
import com.rensaar.solarlayout.site.domain.overlaps
import com.rensaar.solarlayout.site.domain.placesInside
import com.rensaar.solarlayout.site.domain.readiness
import com.rensaar.solarlayout.site.domain.splitPlots
import com.rensaar.solarlayout.site.domain.voltagesToCheck
import java.time.LocalDate

/**
 * A site import with what the review shows beside it: plots that share land,
 * plots that it splits, the lines to check, by place, what it [changes], its
 * [readiness], and the number of the site's [nextRevision], which confirming
 * makes.
 * The changes are null for a project that had no site, as there is nothing to
 * compare with. The next revision is null once the import is closed, as it can
 * no longer make one.
 */
data class ImportReview(
    val import: SiteImport,
    val overlaps: List<Overlap>,
    val splitPlots: List<SplitPlot>,
    val linesToCheck: Set<Int>,
    val changes: List<Change>?,
    val readiness: Readiness,
    val nextRevision: Int?,
)

/** The [import] with what its review shows, against the revision it [startedFrom]. */
internal fun SiteStores.review(
    import: SiteImport,
    startedFrom: SiteRevision? = startOf(import),
) = ImportReview(
    import = import,
    overlaps = import.overlaps(),
    splitPlots = startedFrom?.let(import::splitPlots).orEmpty(),
    linesToCheck = import.shapes.voltagesToCheck(setbackRules()).keys,
    changes = startedFrom?.let(import::changesAgainst),
    readiness = readinessOf(import, startedFrom),
    nextRevision = if (import.isDraft) sites.ofProject(import.projectId).nextRevision else null,
)

/** The [import]'s readiness, against the site's current revision and the revision it [startedFrom]. */
internal fun SiteStores.readinessOf(
    import: SiteImport,
    startedFrom: SiteRevision? = startOf(import),
) = import.readiness(sites.ofProject(import.projectId)?.currentRevision, startedFrom, setbackRules())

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
    private val stores: SiteStores,
    private val files: LandFiles,
    private val projects: Projects,
    private val rules: SiteRules,
    private val ports: CommonPorts,
) : UseCase<StartImportFromFile.Command, ImportReview>(Access.Requires(Permission.SITE_MANAGE)) {
    /** The upload at [key], which the person calls [fileName], with what they know of its survey. */
    data class Command(
        val projectId: ProjectId,
        val key: String,
        val fileName: String,
        val accuracy: Length? = null,
        val surveyDate: LocalDate? = null,
    )

    override fun execute(
        actor: Actor,
        command: Command,
    ): ImportReview {
        val (key, name) = checked(command)
        if (!projects.exists(actor, command.projectId)) throw NotFound("project ${command.projectId}")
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
            val current = stores.currentRevisionOf(command.projectId)
            val import =
                NewImports(ports.ids, rules.names).fromFile(project, land, current, now)
            stores.imports.add(import, key, actor.userId)
            ports.events.record(importEvent("started", actor, import))
            stores.review(import, current)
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

private fun SiteStores.currentRevisionOf(projectId: ProjectId) =
    sites.ofProject(projectId)?.let { revisions.find(it.id, it.currentRevision) }

/**
 * Starts a draft from the current revision of a project's site, without a
 * file, to change names and facts. A project without a site is not found.
 */
class StartImportFromCurrentRevision(
    private val stores: SiteStores,
    private val rules: SiteRules,
    private val ports: CommonPorts,
) : UseCase<ProjectId, ImportReview>(Access.Requires(Permission.SITE_MANAGE)) {
    override fun execute(
        actor: Actor,
        command: ProjectId,
    ): ImportReview =
        stores.starting(actor, command, ports) { project ->
            val current = stores.currentRevisionOf(command) ?: throw NotFound("site of project $command")
            val import =
                NewImports(ports.ids, rules.names)
                    .fromCurrentRevision(project, current, actor.userId, ports.clock.now())
            stores.imports.add(import, file = null, actor.userId)
            ports.events.record(importEvent("started", actor, import))
            stores.review(import, current)
        }
}

/** 1 page of a project's draft and its confirmed and discarded imports, or only those in 1 state, newest first. */
class ListSiteImports(
    private val stores: SiteStores,
    private val projects: Projects,
    private val ports: CommonPorts,
) : UseCase<ListSiteImports.Query, Page<SiteImportOverview>>(Access.Requires(Permission.SITE_READ)) {
    data class Query(
        val projectId: ProjectId,
        val page: PageRequest,
        val state: ImportState? = null,
    )

    override fun execute(
        actor: Actor,
        command: Query,
    ): Page<SiteImportOverview> {
        if (!projects.exists(actor, command.projectId)) throw NotFound("project ${command.projectId}")
        return ports.transactions.read { stores.imports.page(command.projectId, command.state, command.page) }
    }
}

/** 1 import, with what its review shows. */
class GetSiteImport(
    private val stores: SiteStores,
    private val ports: CommonPorts,
) : UseCase<SiteImportId, ImportReview>(Access.Requires(Permission.SITE_READ)) {
    override fun execute(
        actor: Actor,
        command: SiteImportId,
    ): ImportReview =
        ports.transactions.read {
            val import = stores.imports.find(command) ?: throw NotFound("site import $command")
            stores.review(import)
        }
}

/** 1 page of an import's shapes, in the file's order. */
class ListDraftShapes(
    private val stores: SiteStores,
    private val ports: CommonPorts,
) : UseCase<ListDraftShapes.Query, ListDraftShapes.Result>(Access.Requires(Permission.SITE_READ)) {
    /** The page after the shape at [after], or the first. */
    data class Query(
        val importId: SiteImportId,
        val after: Int?,
        val limit: Int,
        val filter: ShapeFilter = ShapeFilter(),
    )

    /**
     * The [page], with the places of the shapes that are [joinable], by place
     * the [voltagesToCheck] of its lines, by place the [blockers] and the
     * [notices] of the import's readiness about each shape on it (Q29, Q46,
     * Q47), by place the [overlaps] of its matches with areas and the [distances] of those
     * with lines and points, and by place the [closingLengths] of plots joined from points.
     */
    data class Result(
        val page: Page<DraftShape>,
        val voltagesToCheck: Map<Int, VoltageToCheck>,
        val joinable: Set<Int>,
        val blockers: Map<Int, List<ProblemKind>>,
        val notices: Map<Int, List<NoticeKind>>,
        val overlaps: Map<Int, Double>,
        val distances: Map<Int, Length>,
        val closingLengths: Map<Int, Length>,
    )

    /** Reads the whole import, as the readiness that gives each shape its blockers and notices needs every shape. */
    override fun execute(
        actor: Actor,
        command: Query,
    ): Result =
        ports.transactions.read {
            val import = stores.imports.find(command.importId) ?: throw NotFound("site import ${command.importId}")
            val startedFrom = stores.startOf(import)
            val readiness = stores.readinessOf(import, startedFrom)
            val places = command.filter.placesPassing(import) { readiness }
            val after = command.after ?: 0
            val page =
                Page.of(
                    import.shapes.filter { it.place > after && (places == null || it.place in places) },
                    command.limit,
                )
            val onPage = page.items.map { it.place }.toSet()
            Result(
                page,
                page.items.voltagesToCheck(stores.setbackRules()),
                page.items
                    .filter { import.canJoin(it) }
                    .map { it.place }
                    .toSet(),
                readiness.blockers
                    .filter { it.place in onPage }
                    .groupBy({ checkNotNull(it.place) }, { it.kind }),
                readiness.notices
                    .filter { it.place in onPage }
                    .groupBy({ checkNotNull(it.place) }, { it.kind }),
                startedFrom?.let(page.items::matchOverlaps).orEmpty(),
                startedFrom?.let(page.items::matchDistances).orEmpty(),
                import.closingLengths(),
            )
        }
}

/**
 * 1 page of what confirming an import does to each plot and obstacle: first
 * those of the revision it started from, then the added ones.
 */
class ListSiteChanges(
    private val stores: SiteStores,
    private val ports: CommonPorts,
) : UseCase<ListSiteChanges.Query, Page<Change>>(Access.Requires(Permission.SITE_READ)) {
    /** The page after the first [after] changes, of the [kind] only when it is given. */
    data class Query(
        val importId: SiteImportId,
        val after: Int,
        val limit: Int,
        val kind: ChangeKind? = null,
    )

    override fun execute(
        actor: Actor,
        command: Query,
    ): Page<Change> {
        val (import, startedFrom) =
            ports.transactions.read {
                val import = stores.imports.find(command.importId) ?: throw NotFound("site import ${command.importId}")
                import to stores.startOf(import)
            }
        val changes = startedFrom?.let(import::changesAgainst).orEmpty().filter { command.kind in setOf(null, it.kind) }
        return Page.of(changes.drop(command.after), command.limit)
    }
}

/** Every shape of an import at once, for a map. */
class GetDraftMap(
    private val stores: SiteStores,
    private val ports: CommonPorts,
) : UseCase<GetDraftMap.Query, GetDraftMap.Result>(Access.Requires(Permission.SITE_READ)) {
    data class Query(
        val importId: SiteImportId,
        val filter: ShapeFilter = ShapeFilter(),
    )

    /**
     * The [import], with the [shapes] to show, and by place the [overlaps] of
     * their matches with areas and the [distances] of those with lines and
     * points.
     */
    data class Result(
        val import: SiteImport,
        val shapes: List<DraftShape>,
        val overlaps: Map<Int, Double>,
        val distances: Map<Int, Length>,
    )

    override fun execute(
        actor: Actor,
        command: Query,
    ): Result =
        ports.transactions.read {
            val import = stores.imports.find(command.importId) ?: throw NotFound("site import ${command.importId}")
            val startedFrom = stores.startOf(import)
            val places = command.filter.placesPassing(import) { stores.readinessOf(import, startedFrom) }
            val shapes = if (places == null) import.shapes else import.shapes.filter { it.place in places }
            Result(
                import,
                shapes,
                startedFrom?.let(shapes::matchOverlaps).orEmpty(),
                startedFrom?.let(shapes::matchDistances).orEmpty(),
            )
        }
}

/**
 * The shapes of a draft that the user can choose as a plot or obstacle of
 * the revision it started from, each with how much of it they cover or how
 * far they lie from it. A plot
 * or obstacle that the revision does not have is not found.
 */
class ListMatchCandidates(
    private val stores: SiteStores,
    private val ports: CommonPorts,
) : UseCase<ListMatchCandidates.Query, MatchCandidates>(Access.Requires(Permission.SITE_READ)) {
    data class Query(
        val importId: SiteImportId,
        val id: LandId,
    )

    override fun execute(
        actor: Actor,
        command: Query,
    ): MatchCandidates =
        ports.transactions.read {
            val import = stores.imports.find(command.importId) ?: throw NotFound("site import ${command.importId}")
            stores.startOf(import)?.let { import.matchCandidates(command.id, it) }
                ?: throw NotFound("plot or obstacle ${command.id}")
        }
}
