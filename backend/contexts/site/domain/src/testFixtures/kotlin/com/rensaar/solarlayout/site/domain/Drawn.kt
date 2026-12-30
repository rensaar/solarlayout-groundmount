package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.IdGenerator
import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.UserId
import org.locationtech.jts.geom.Coordinate
import java.time.Instant
import java.time.ZoneId
import java.util.UUID

/** Shapes drawn in metres east and north of 1 place, and the sites made of them. */
object Drawn {
    private val plane = LocalPlane(Position(75.9, 17.7))
    private var lastId = 0L

    /** IDs that count up, so each is new. */
    val ids = IdGenerator { UUID(0, ++lastId) }
    val zone: ZoneId = ZoneId.of("Asia/Kolkata")
    val timeZones = TimeZones { zone }
    val now: Instant = Instant.parse("2026-12-17T08:00:00Z")
    val tenant = TenantId(UUID(0, 1))
    val project = ProjectId(UUID(0, 2))
    val user = UserId(UUID(0, 3))
    val source =
        Source(now, user, file = OriginalFile("land.kml", "checksum", 10, "application/vnd.google-earth.kml+xml"))

    fun at(
        east: Double,
        north: Double,
    ): Position = plane.positionOf(Coordinate(east, north))

    fun path(vararg points: Pair<Number, Number>): List<Position> =
        points.map { (east, north) -> at(east.toDouble(), north.toDouble()) }

    fun line(vararg points: Pair<Number, Number>) = LineShape(path(*points))

    fun point(
        east: Number,
        north: Number,
    ) = PointShape(at(east.toDouble(), north.toDouble()))

    /** The corners of a rectangle, closed. */
    fun corners(
        east: Number,
        north: Number,
        width: Number,
        height: Number,
    ): List<Position> {
        val (west, south) = east.toDouble() to north.toDouble()
        val (right, top) = west + width.toDouble() to south + height.toDouble()
        return path(west to south, right to south, right to top, west to top, west to south)
    }

    fun rectangle(
        east: Number,
        north: Number,
        width: Number,
        height: Number,
        vararg holes: List<Position>,
    ) = AreaShape(corners(east, north, width, height), holes.toList())

    /** The facts that a new obstacle of this [kind] starts with as [shape], with this [width]. */
    fun facts(
        kind: ObstacleKind,
        shape: Shape,
        width: Double? = null,
    ) = kind.startsAs(shape.form).let {
        ObstacleFacts(ObstacleType.of(kind), it.height, width?.let(::Length), it.canopyWidth)
    }

    fun land(
        vararg plots: AreaShape,
        obstacles: List<ConfirmedObstacle> = emptyList(),
    ) = ConfirmedLand(plots.mapIndexed { i, shape -> ConfirmedPlot(null, "Plot ${i + 1}", shape) }, obstacles, source)

    fun newSite(land: ConfirmedLand): RevisedSite =
        NewSites(ids, timeZones).add(tenant, project, existing = null, land, now)

    /** The area limit of the product: 10,000 ha (Q117). */
    val areaLimit = AreaLimit(Area(100_000_000.0))

    /** "Plot 1" and "Obstacle 1", and "ROAD 1" for a known type. */
    val names =
        DefaultNames { mark, kind, number ->
            "${if (mark == Mark.PLOT) "Plot" else kind ?: "Obstacle"} $number"
        }

    /** What the default word list and setbacks suggest. */
    val suggestions = SiteSuggestions(ObstacleWords(ObstacleWordList.words), SetbackRules(Setbacks.table))
    val starting get() = StartingFacts(suggestions, names)

    /** A draft without a file, from this [current] revision. */
    fun edit(current: SiteRevision): SiteImport =
        NewImports(ids, names).fromCurrentRevision(
            ProjectToChange(tenant, project, inProgress = null),
            current,
            user,
            now,
        )

    /** A draft from a file with these [shapes], in this order, each named after its place: "Shape 1". */
    fun draft(
        vararg shapes: Shape,
        current: SiteRevision? = null,
    ): SiteImport =
        draft(
            shapes.mapIndexed {
                i,
                shape,
                ->
                UploadedShape("Shape ${i + 1}", emptyList(), shape)
            },
            current,
        )

    fun draft(
        shapes: List<UploadedShape>,
        current: SiteRevision? = null,
    ): SiteImport =
        NewImports(ids, names).fromFile(
            ProjectToChange(tenant, project, inProgress = null),
            UploadedLand(shapes, emptyList(), source),
            current,
            suggestions,
            now,
        )
}

fun SiteImport.mark(
    place: Int,
    mark: Mark,
) = mark(Selection.Places(place), mark, Drawn.names, Drawn.now)

fun SiteImport.confirmMatch(
    place: Int,
    id: LandId,
    current: SiteRevision,
) = confirmMatch(place, id, current, Drawn.starting, Drawn.now)

fun SiteImport.resolve(
    place: Int,
    resolution: Resolution,
    current: SiteRevision?,
    at: Instant,
) = resolve(place, resolution, current, Drawn.starting, at)

fun SiteImport.undoRepair(
    place: Int,
    defect: DefectKind,
    current: SiteRevision?,
    at: Instant,
) = undoRepair(place, defect, current, Drawn.starting, at)

/** Describes a shape by the default setbacks, with this [setback] when it is given. */
fun SiteImport.describe(
    place: Int,
    name: String,
    obstacle: ObstacleDescription?,
    at: Instant,
    setback: GivenSetback? = null,
) = describe(place, ShapeDescription(name, obstacle, setback), SetbackRules(Setbacks.table), at)

fun SiteImport.markAsNew(place: Int) = markAsNew(place, Drawn.starting, Drawn.now)

/** The draft shape at [place]. */
operator fun SiteImport.get(place: Int) = shapes.single { it.place == place }

/** Confirms the draft with the default setbacks, against the revision that it [startedFrom]. */
fun SiteImport.confirm(
    currentRevision: Int?,
    at: Instant,
    startedFrom: SiteRevision? = null,
) = confirm(currentRevision, startedFrom, SetbackRules(Setbacks.table), Drawn.areaLimit, at)

/** The draft as the user reviews it, by the default setbacks. */
fun SiteImport.reviewed(current: SiteRevision? = null) = reviewed(SetbackRules(Setbacks.table), current)

/** The readiness within the area limit of the product. */
fun SiteImport.readiness(
    currentRevision: Int?,
    startedFrom: SiteRevision?,
    rules: SetbackRules,
    limit: AreaLimit = Drawn.areaLimit,
) = reviewed(rules, startedFrom).readiness(currentRevision, startedFrom, rules, limit)

/** The progress within the area limit of the product. */
fun SiteImport.progress(
    currentRevision: Int?,
    suggestions: SiteSuggestions,
    limit: AreaLimit = Drawn.areaLimit,
) = reviewed().progress(currentRevision, suggestions, limit)
