package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.IdGenerator
import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.UserId
import java.time.Instant

/** The states of a site import (lifecycle.md). Only a draft can change. */
enum class ImportState { DRAFT, CONFIRMED, DISCARDED }

/** The kinds of content in a file that are listed and never shown. A link is never followed. */
enum class NotShownKind { IMAGE_OVERLAY, MODEL, TRACK, LINK }

/** 1 thing in a file that is not shown. */
data class NotShown(
    val kind: NotShownKind,
    val name: String?,
)

/** 1 point, line or area as a file holds it. */
data class UploadedShape(
    val name: String?,
    val folder: List<String>,
    val shape: Shape,
    val areaInFile: String? = null,
)

/** What was read from a file. */
data class UploadedLand(
    val shapes: List<UploadedShape>,
    val notShown: List<NotShown>,
    val source: Source,
)

/**
 * Gives a name to a plot or an obstacle without 1, such as "Plot 1", or
 * "Tree 1" for a known type. The words come from the message catalog.
 */
fun interface DefaultNames {
    fun nameOf(
        mark: Mark,
        kind: ObstacleKind?,
        number: Int,
    ): String
}

/** A confirmed import, and the land it gives to the site. */
data class ConfirmedImport(
    val import: SiteImport,
    val land: ConfirmedLand,
)

/**
 * A change to a site being prepared, from a file or from the current
 * revision. It holds the draft that the user reviews.
 */
data class SiteImport(
    val id: SiteImportId,
    val tenantId: TenantId,
    val projectId: ProjectId,
    val siteId: SiteId?,
    /** The revision that was current when the draft started, absent when the project had no site. */
    val startedFrom: Int?,
    val shapes: List<DraftShape>,
    val notShown: List<NotShown>,
    val source: Source,
    val state: ImportState,
    val version: Long,
    val createdAt: Instant,
    val updatedAt: Instant,
    /**
     * The outlines that may be the site's boundary, the largest first. They
     * are found again when an area that the file draws is fixed or its repair
     * is undone (A55). Marking a shape does not change them.
     */
    val suggestedOutlines: List<SuggestedOutline> = emptyList(),
    /** Whether the user said that the obstacles are complete, for the plots as they are now (A61). */
    val obstaclesChecked: Boolean = false,
    /** The questions that the user answered in this import (A62). */
    val answered: Set<Question> = emptySet(),
    /** What the user did, in order: what is done, and then what is undone and can come back (Q78). */
    val changes: List<DraftChange> = emptyList(),
    /**
     * Whether no plot of the file matched when the draft started, so that the
     * review has the steps of a first import. It stays so (A109, A116). Null
     * without a site before, and for a draft from the current revision.
     */
    val differentLand: Boolean? = null,
    /** The setback that the user gave the site for all its plots. Without one, the default applies. */
    val plotSetback: Length? = null,
    /** Who keeps the land that 2 plots share, as the user said, in order. It holds while both are plots (A140). */
    val sharedLandAnswers: List<SharedLandAnswer> = emptyList(),
) {
    /** The file's shapes that a confirmation leaves out. What a used plot was joined from is not. */
    internal val leftOut: List<DraftShape>
        get() {
            val joined = shapes.filter { it.isUsed }.flatMap { it.joinedFrom }.toSet()
            return ownShapes.filter { !it.isUsed && it.joinedFrom.isEmpty() && it.place !in joined }
        }

    /** The file's shapes that nobody has marked, which are left out too. */
    internal val unmarked get() = leftOut.filter { it.mark == null }

    /** The areas that the user has to fix or leave out, worked out at most once. */
    internal val areasToFix: List<AreaToFix> by lazy { findAreasToFix() }

    internal val byPlace by lazy { shapes.associateBy { it.place } }

    /** The shapes joined from others, by what they are joined from. */
    internal val byParts by lazy { shapes.filter { it.joinedFrom.isNotEmpty() }.groupBy { it.joinedFrom } }

    /** The outlines that the lines of each folder draw, in order, by their first line. */
    internal val outlinesOfLines by lazy {
        val lines = shapes.filter { it.uploaded is LineShape }
        if (lines.isEmpty()) emptyMap() else outlinesDrawnBy(lines).withIndex().associateBy { it.value.places.first() }
    }

    /** The land of each plot without an open defect. The land of another is not known yet (A64). */
    internal val knownPlots by lazy { shapes.filter { it.mark == Mark.PLOT }.mapNotNull { it.plotShape } }

    /** The area of these plots together, with shared land counted once. Worked out at most once, as it takes long. */
    internal val knownLand: Area by lazy { if (knownPlots.isEmpty()) Area(0.0) else Land(knownPlots).area }

    /** The boundary of each suggested outline, worked out at most once, because joining the land takes long. */
    internal val outlineBoundaries: Map<SuggestedOutline, Lazy<AreaShape>> by lazy {
        suggestedOutlines.associateWith { lazy { boundaryDrawnFor(it) } }
    }

    /**
     * Marks each selected shape as [mark]. Shapes that cannot be it, such as
     * points for a plot, are passed over, unless no other shape is selected.
     * Obstacles may get their type, the [kind], in the same change (A65), and
     * then a shape that cannot be of that type is passed over too.
     */
    fun mark(
        selection: Selection,
        mark: Mark,
        names: DefaultNames,
        at: Instant,
        kind: ObstacleKind? = null,
    ): SiteImport =
        changeShapes(at, UserAction.MARK) {
            refuseUnless(kind == null || mark == Mark.OBSTACLE, Refusal.NOT_AN_OBSTACLE)
            val marked = selected(selection).filter { it.cannotBe(mark, kind) == null }
            val passedOver = passedOver(selection, mark, kind)
            if (marked.isEmpty() && passedOver.isNotEmpty()) {
                throw ChangeRefused(Refusal.CANNOT_BE_THAT, passedOver)
            }
            val free = shapes.freeNames(names)
            shapes.with(marked.map { it.markedAs(mark).ofKind(kind).named(free) })
        }

    /**
     * Changes a shape's name and, for an obstacle, its facts. A fact that its
     * type does not have is cleared. The user may also give the shape a setback
     * of its own, or take it away (Q103). The [rules] say when it goes with the facts.
     */
    fun describe(
        place: Int,
        description: ShapeDescription,
        rules: SetbackRules,
        at: Instant,
    ): SiteImport =
        change(at, UserAction.DESCRIBE) {
            copy(shapes = shapes.with(shapeAt(place).described(description, rules)))
        }

    /** Joins the selected points, in the file's order, into 1 plot. Its last point is joined to its first. */
    fun joinPoints(
        points: Selection,
        names: DefaultNames,
        current: SiteRevision?,
        at: Instant,
    ): SiteImport =
        changeShapes(at, UserAction.JOIN_POINTS) {
            val joined = join(selected(points)) ?: throw ChangeRefused(Refusal.TOO_FEW_POINTS)
            val matched =
                copy(
                    shapes = shapes + joined.markedAs(Mark.PLOT),
                ).matched(current, setOf(joined.place)).shapes
            matched.with(matched.last().named(shapes.freeNames(names)))
        }

    /** Fixes the boundary at [place]. In a corrected file, new land is then taken as at the start (A121). */
    fun resolve(
        place: Int,
        resolution: Resolution,
        current: SiteRevision?,
        starting: StartingFacts,
        at: Instant,
    ): SiteImport =
        change(at, UserAction.RESOLVE) {
            withBoundary(place, current, { it.resolved(resolution) }) { found ->
                if (differentLand == false) starting.takenIn(this, place, found) else this
            }
        }

    /**
     * Undoes a repair, which leaves the defect undone, or what the user
     * resolved, which brings back the state before it (Q66, A40).
     */
    fun undoRepair(
        place: Int,
        defect: DefectKind,
        current: SiteRevision?,
        at: Instant,
    ): SiteImport =
        change(at, UserAction.UNDO_REPAIR) {
            withBoundary(place, current, { it.undone(defect) })
        }

    /**
     * The user says that the shape at [place] is this plot or obstacle of the
     * [current] revision. Another shape that was matched with it is new, or is
     * left out when it is the same land (A107, A114).
     */
    fun confirmMatch(
        place: Int,
        id: LandId,
        current: SiteRevision,
        starting: StartingFacts,
        at: Instant,
    ): SiteImport =
        changeShapes(at, UserAction.CONFIRM_MATCH) {
            refuseUnless(current.number == startedFrom && id in current.landIds, Refusal.NO_SUCH_MATCH)
            val shape = shapeAt(place)
            refuseUnless(!isCarriedOver(shape), Refusal.NO_SUCH_MATCH)
            refuseUnless(id.mark in shape.marks, Refusal.CANNOT_BE_THAT)
            // An obstacle's type and facts fit only the form it has (A95).
            val isSameForm = id !is ObstacleId || current.obstacle(id).shape.form == shape.drawn.form
            refuseUnless(isSameForm, Refusal.CANNOT_BE_THAT)
            val plane = LocalPlane(current.centroid)
            // An outline and an area inside it would be the same land twice (A113).
            val (sameLand, others) =
                ownShapes
                    .filter { it.match?.id == id && it.place != place }
                    .partition { id is PlotId && areNested(it, shape, plane) }
            val replaced = sameLand.map { it.leftOut() } + starting.asNew(others, shapes)
            shapes.with(replaced + shape.matchedAs(Match(id), current))
        }

    /**
     * The user says that the shape at [place] is not what it was matched with,
     * but a new plot or obstacle. The import takes no other match for that
     * plot or obstacle (A114).
     */
    fun markAsNew(
        place: Int,
        starting: StartingFacts,
        at: Instant,
    ): SiteImport =
        changeShapes(at, UserAction.MARK_AS_NEW) {
            val shape = shapeAt(place)
            refuseUnless(shape.match != null && !isCarriedOver(shape), Refusal.NO_SUCH_MATCH)
            shapes.with(starting.asNew(listOf(shape), shapes))
        }

    /** What confirming would do to each plot and obstacle. Without a [current] revision, each one is added. */
    fun changesAgainst(current: SiteRevision?): List<Change> {
        val known = current?.let(::changesOfLand).orEmpty()
        val added = shapes.filter { it.isUsed && it.landId == null }
        return known + added.map { Change(ChangeKind.ADDED, checkNotNull(it.mark), it.name, place = it.place) }
    }

    /**
     * The import confirmed, with the land it gives to the site. Fails with
     * every reason at once when the draft is not ready, or when the site's
     * [currentRevision] is not the one it [startedFrom]. The setback [rules]
     * say how near a plot an obstacle added by hand is kept (A80), and the
     * [limit] how much land the plots may have (Q117).
     */
    fun confirm(
        currentRevision: Int?,
        startedFrom: SiteRevision?,
        rules: SetbackRules,
        limit: AreaLimit,
        at: Instant,
    ): ConfirmedImport {
        val confirmed = closed(ImportState.CONFIRMED, at)
        val reviewed = reviewed(rules, startedFrom)
        val problems = reviewed.blockers(currentRevision, limit)
        if (problems.isNotEmpty()) throw ConfirmationRefused(problems)
        val used = reviewed.import.shapes
        val land =
            ConfirmedLand(used.mapNotNull { it.toPlot() }, used.mapNotNull { it.toObstacle() }, source, plotSetback)
        return ConfirmedImport(confirmed, land)
    }

    /** Whether it is still open: a confirmed or discarded import no longer changes. */
    val isDraft: Boolean get() = state == ImportState.DRAFT

    fun discard(at: Instant): SiteImport = closed(ImportState.DISCARDED, at)

    companion object {
        /** The fewest points that make a plot. They must lie in different places too (Q29). */
        const val FEWEST_POINTS_TO_JOIN = 3
    }
}

/** What confirming would do to each plot and obstacle of the [current] revision. */
private fun SiteImport.changesOfLand(current: SiteRevision): List<Change> {
    val matching = Matching(current)
    val byLand = shapes.filter { it.landId != null }.associateBy { it.landId }
    return current.landIds.map { id ->
        val shape = byLand[id] ?: return@map Change(ChangeKind.REMOVED, id.mark, current.nameOf(id), id)
        matching.changeOf(id, shape)
    }
}

/** Whether [shape] can be joined with others into a plot: a point, while the draft takes new shapes (Q29, Q36). */
fun SiteImport.canJoin(shape: DraftShape): Boolean =
    isDraft && source.editedFrom == null && !isCarriedOver(shape) && shape.uploaded is PointShape

internal fun SiteImport.shapeAt(place: Int) = byPlace[place] ?: throw UnknownShape(place)

/**
 * The selected shapes. An obstacle added by hand is left alone, as it is
 * removed or brought back instead, unless nothing else is selected.
 */
fun SiteImport.selected(selection: Selection): List<DraftShape> {
    val selected = ownShapes.filter(selection::selects)
    if (selection is Selection.Places) {
        val unknown = selection.places - shapes.map { it.place }.toSet()
        if (unknown.isNotEmpty()) throw UnknownShape(unknown.first())
        refuseUnless(selected.isNotEmpty() || selection.places.isEmpty(), Refusal.CANNOT_BE_THAT)
    }
    return selected
}

private fun SiteImport.join(selected: List<DraftShape>) = joinedPlot(selected, shapes.size + 1)

/**
 * The draft with the shapes at these [places] matched again, because their
 * boundaries changed, together with the outlines [found] that this changes:
 * those that they are a part of now, or that a part of the plot they were in
 * makes now (A119).
 */
internal fun SiteImport.matched(
    current: SiteRevision?,
    places: Set<Int>,
    found: List<FoundOutline> = emptyList(),
): SiteImport =
    if (current == null || places.isEmpty()) {
        this
    } else {
        val parts = ownShapes.filter { it.joinedFrom.any(places::contains) }.flatMap { it.joinedFrom }.toSet() + places
        val changed = found.filter { outline -> outline.outline.places.any { it in parts } }
        copy(shapes = Rematching(this, current, places, joinedOutlines(changed)).shapes())
    }

/** 1 plot from the points among [selected], in the file's order; null when they are fewer than 3 places. */
private fun joinedPlot(
    selected: List<DraftShape>,
    place: Int,
): DraftShape? {
    val points = selected.filter { it.uploaded is PointShape }
    val corners = points.flatMap { it.uploaded.positions }
    if (corners.toSet().size < SiteImport.FEWEST_POINTS_TO_JOIN) return null
    val plot =
        DraftShape(place, null, emptyList(), AreaShape(corners + corners.first()), joinedFrom = points.map { it.place })
    return plot.checked(plot.check())
}

/** A project has a change in progress, its draft [importId], so a second is refused (ADR 043). */
class ChangeInProgress(
    val importId: SiteImportId,
) : RuntimeException("The project has a change in progress: $importId")

/** The project that an import starts for, with its change [inProgress], if it has 1. */
class ProjectToChange(
    val tenantId: TenantId,
    val projectId: ProjectId,
    val inProgress: SiteImportId?,
)

/** Starts drafts: a project has at most 1 change in progress (ADR 043). */
class NewImports(
    private val ids: IdGenerator,
    private val names: DefaultNames,
) {
    /**
     * A draft of what was read from a file. Areas are checked at once. A file
     * with only points also gets 1 plot joined from them. If the project has a
     * site, each clear match with the [current] revision is taken (A106), and
     * when a plot matches, so are the [suggestions] (A111). The site's
     * obstacles added by hand come after them (Q88). Refused when the project
     * has a change in progress.
     */
    fun fromFile(
        project: ProjectToChange,
        uploaded: UploadedLand,
        current: SiteRevision?,
        suggestions: SiteSuggestions,
        at: Instant,
    ): SiteImport {
        refuseSecond(project)
        if (uploaded.shapes.isEmpty()) throw NoUsableShape()
        val shapes =
            uploaded.shapes.mapIndexed { i, read ->
                val shape = read.at(place = i + 1)
                if (read.shape is AreaShape) shape.checked(shape.check()) else shape
            }
        // A joined plot is named now, so its row has a name before it is accepted (A39).
        val joined =
            if (shapes.all { it.uploaded is PointShape }) {
                joinedPlot(shapes, shapes.size + 1)?.named(shapes.freeNames(names), Mark.PLOT)
            } else {
                null
            }
        val found = OutlineSuggestions.findIn(shapes)
        val draft =
            emptyDraft(project, current, uploaded.source, at).copy(
                shapes = shapes + listOfNotNull(joined),
                notShown = uploaded.notShown,
                suggestedOutlines = found.map { it.outline },
            )
        if (current == null) return draft
        val outlines = draft.newOutlines(found)
        val joinedAgain = JoinedAgain(shapes, current).plots(first = draft.shapes.size + outlines.size + 1)
        val matched = draft.copy(shapes = Matching(current).match(draft.shapes, outlines + joinedAgain))
        val taken = matched.takingSuggested(found, suggestions, names)
        return taken.copy(shapes = taken.shapes + current.obstaclesByHand(after = taken.shapes.size))
    }

    private fun UploadedShape.at(place: Int): DraftShape {
        val name = nameOf(this)
        return DraftShape(place, name, folder, shape, areaInFile, nameInFile = name)
    }

    /** Each joined outline that the draft does not hold yet. */
    private fun SiteImport.newOutlines(found: List<FoundOutline>) =
        joinedOutlines(found).filter { it.place > shapes.size }

    private fun refuseSecond(project: ProjectToChange) {
        if (project.inProgress != null) throw ChangeInProgress(project.inProgress)
    }

    private fun nameOf(read: UploadedShape) =
        read.name
            ?.trim()
            ?.take(DraftShape.NAME_MAX)
            ?.ifEmpty { null }

    /**
     * A draft without a file. Each shape is already what it is in the
     * [current] revision, so that names, facts and obstacles are left to change.
     * Refused when the project has a change in progress.
     */
    fun fromCurrentRevision(
        project: ProjectToChange,
        current: SiteRevision,
        by: UserId,
        at: Instant,
    ): SiteImport {
        refuseSecond(project)
        val shapes =
            current.landIds.mapIndexed { i, id -> current.asDraftShape(id, place = i + 1) }
        val source = Source(at, by, editedFrom = current.number)
        return emptyDraft(project, current, source, at).copy(shapes = shapes)
    }

    private fun emptyDraft(
        project: ProjectToChange,
        current: SiteRevision?,
        source: Source,
        at: Instant,
    ) = SiteImport(
        id = SiteImportId.next(ids),
        tenantId = project.tenantId,
        projectId = project.projectId,
        siteId = current?.siteId,
        startedFrom = current?.number,
        shapes = emptyList(),
        notShown = emptyList(),
        source = source,
        state = ImportState.DRAFT,
        version = 0,
        createdAt = at,
        updatedAt = at,
        plotSetback = current?.plotSetback,
    )
}

/** The plot or obstacle with this [id] as a draft shape, which is already what it is in this revision. */
private fun SiteRevision.asDraftShape(
    id: LandId,
    place: Int,
): DraftShape {
    val origin = if (id is ObstacleId) obstacle(id).origin else Origin.FILE
    return DraftShape(place, nameOf(id), emptyList(), shapeOf(id), origin = origin)
        .matchedAs(Match(id), this)
}

/** The obstacles added by hand, for a draft with this many shapes before them. */
private fun SiteRevision.obstaclesByHand(after: Int): List<DraftShape> =
    obstacles
        .filter { it.origin == Origin.BY_HAND }
        .mapIndexed { i, obstacle -> asDraftShape(obstacle.id, after + i + 1) }
