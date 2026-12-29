package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.IdGenerator
import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.TenantId
import java.time.Instant
import java.time.ZoneId

/** Finds the time zone of a place, as a port so that tests can fix it. */
fun interface TimeZones {
    fun at(position: Position): ZoneId
}

/** A plot from a confirmed draft. [id] is the plot it was matched with, absent for new land. */
data class ConfirmedPlot(
    val id: PlotId?,
    val name: String,
    val shape: AreaShape,
    val ownSetback: Length? = null,
) {
    internal fun measuredOn(
        plane: LocalPlane,
        id: PlotId,
    ): Plot {
        require(shape.boundaries.all { it.first() == it.last() }) { "A plot's boundaries are closed: $name" }
        val polygon = plane.polygonOf(shape)
        require(polygon.isValid) { "A plot's boundaries do not cross: $name" }
        return Plot(id, name, shape, Area(polygon.area), Length(polygon.exteriorRing.length), ownSetback)
    }
}

/** An obstacle from a confirmed draft. [id] is the obstacle it was matched with, absent for a new one. */
data class ConfirmedObstacle(
    val id: ObstacleId?,
    val name: String,
    val shape: Shape,
    val facts: ObstacleFacts,
    val origin: Origin = Origin.FILE,
    val ownSetback: Length? = null,
)

/** What a confirmed draft gives to a site: its next plots and obstacles, where they came from, and its plot setback. */
data class ConfirmedLand(
    val plots: List<ConfirmedPlot>,
    val obstacles: List<ConfirmedObstacle>,
    val source: Source,
    val plotSetback: Length? = null,
)

/**
 * 1 fixed, numbered state of a site's land (ADR 039). It is measured once,
 * when it is created, and never changes. It has at least 1 plot, and no ID
 * twice.
 */
data class SiteRevision(
    val siteId: SiteId,
    val number: Int,
    val plots: List<Plot>,
    val obstacles: List<Obstacle>,
    val centroid: Position,
    val timeZone: ZoneId,
    /** The land inside the plots. Land that plots share counts once. */
    val area: Area,
    /** The length of the outer edge of the plots together. */
    val perimeter: Length,
    val source: Source,
    val createdAt: Instant,
    /** The setback that the user gave the site for all its plots. Without one, the default applies. */
    val plotSetback: Length? = null,
) {
    init {
        requireSetback(plotSetback)
        require(plots.isNotEmpty()) { "A site revision has at least 1 plot" }
        val ids = plots.map { it.id.uuid } + obstacles.map { it.id.uuid }
        require(ids.toSet().size == ids.size) { "A site revision has no ID twice" }
    }

    /** The plane that the land was measured on (ADR 041). */
    private val plane by lazy { LocalPlane(centroid) }

    /** The areas of the plots added up, so land that they share counts for each of them (Q28). */
    val sumOfPlotAreas: Area get() = Area(plots.sumOf { it.area.squareMetres })

    /**
     * Whether 2 plots share land, more than an error of drawing (A30). It
     * compares each plot with each other one, because a site has few plots:
     * 400 of them took about 0.05 s.
     */
    val plotsShareLand: Boolean
        get() {
            val drawn = plots.map { plane.polygonOf(it.shape) }
            return drawn.withIndex().any { (i, plot) -> drawn.drop(i + 1).any { sharedLand(plot, it) != null } }
        }

    /** The area of an [obstacle] drawn as an area, without holes; null for a line or a point (Q64). */
    fun areaOf(obstacle: Obstacle): Area? = (obstacle.shape as? AreaShape)?.let { Area(plane.polygonOf(it).area) }

    /** The length of an [obstacle] drawn as a line; null for an area or a point (Q64). */
    fun lengthOf(obstacle: Obstacle): Length? =
        (obstacle.shape as? LineShape)?.let { Length(plane.geometryOf(it).length) }

    internal val landIds: List<LandId> get() = plots.map { it.id } + obstacles.map { it.id }

    private val plotsById by lazy { plots.associateBy { it.id } }
    private val obstaclesById by lazy { obstacles.associateBy { it.id } }

    internal fun plot(id: PlotId): Plot = plotsById.getValue(id)

    internal fun obstacle(id: ObstacleId): Obstacle = obstaclesById.getValue(id)

    internal fun shapeOf(id: LandId): Shape =
        when (id) {
            is PlotId -> plot(id).shape
            is ObstacleId -> obstacle(id).shape
        }
}

/** A site with a revision that was just made. The 2 are stored together. */
data class RevisedSite(
    val site: Site,
    val revision: SiteRevision,
)

/** The states of a site (lifecycle.md). A removed site never changes again, and its revisions are kept (ADR 049). */
enum class SiteState { ACTIVE, REMOVED }

/** The land available to 1 project. It decides which revision comes next, and holds no land itself. */
data class Site(
    val id: SiteId,
    val tenantId: TenantId,
    val projectId: ProjectId,
    val state: SiteState,
    val currentRevision: Int,
    val version: Long,
    val createdAt: Instant,
    val updatedAt: Instant,
) {
    private fun refuseIfRemoved() {
        if (state == SiteState.REMOVED) throw SiteRemoved(id)
    }

    /**
     * The site, removed. Its project's [openDraft] ends with it, so the person
     * must have been told of that draft: [toldOf] names it (A105).
     */
    fun remove(
        openDraft: SiteImportId?,
        toldOf: SiteImportId?,
        at: Instant,
    ): Site {
        refuseIfRemoved()
        if (openDraft != null && openDraft != toldOf) throw DraftNotNamed(openDraft)
        return copy(state = SiteState.REMOVED, updatedAt = at)
    }

    /** The site with [land] as its next revision. Land without an ID gets a new one from [ids]. */
    fun revise(
        land: ConfirmedLand,
        ids: IdGenerator,
        timeZones: TimeZones,
        at: Instant,
    ): RevisedSite {
        refuseIfRemoved()
        val measured = Land(land.plots.map { it.shape })
        val number = nextRevision
        val revision =
            SiteRevision(
                siteId = id,
                number = number,
                plots = land.plots.map { it.measuredOn(measured.plane, it.id ?: PlotId.next(ids)) },
                obstacles =
                    land.obstacles.map {
                        Obstacle(it.id ?: ObstacleId.next(ids), it.name, it.shape, it.facts, it.origin, it.ownSetback)
                    },
                centroid = measured.centroid,
                timeZone = timeZones.at(measured.centroid),
                area = measured.area,
                perimeter = measured.perimeter,
                source = land.source,
                createdAt = at,
                plotSetback = land.plotSetback,
            )
        return RevisedSite(copy(currentRevision = number, updatedAt = at), revision)
    }
}

/** The number that the site's next revision gets: 1 for a project that has no site (B4). */
val Site?.nextRevision: Int get() = (this?.currentRevision ?: 0) + 1

/** The site is removed, so nothing about it changes (ADR 049). */
class SiteRemoved(
    val siteId: SiteId,
) : RuntimeException("The site is removed: $siteId")

/** A removal would end [importId], a draft that the person was not told of (A105). */
class DraftNotNamed(
    val importId: SiteImportId,
) : RuntimeException("The removal does not name the open draft: $importId")

/** A project already has a site, so a second is refused (ADR 040). */
class ProjectHasSite(
    val projectId: ProjectId,
) : RuntimeException("The project has a site: $projectId")

/** Adds a site to a project: a project has at most 1 that is not removed (ADR 040, ADR 049). */
class NewSites(
    private val ids: IdGenerator,
    private val timeZones: TimeZones,
) {
    /** A new site at revision 1, unless the project has an [existing] one that is not removed. */
    fun add(
        tenantId: TenantId,
        projectId: ProjectId,
        existing: Site?,
        land: ConfirmedLand,
        at: Instant,
    ): RevisedSite {
        if (existing?.state == SiteState.ACTIVE) throw ProjectHasSite(projectId)
        val site =
            Site(
                SiteId.next(ids),
                tenantId,
                projectId,
                SiteState.ACTIVE,
                currentRevision = 0,
                version = 0,
                createdAt = at,
                updatedAt = at,
            )
        return site.revise(land, ids, timeZones, at)
    }
}
