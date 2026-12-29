package com.rensaar.solarlayout.site.adapter.persistence

import com.rensaar.solarlayout.application.StaleVersion
import com.rensaar.solarlayout.persistence.Stamp
import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.UserId
import com.rensaar.solarlayout.site.application.SiteRepository
import com.rensaar.solarlayout.site.application.SiteRevisionRepository
import com.rensaar.solarlayout.site.application.SiteRevisionSummary
import com.rensaar.solarlayout.site.domain.Area
import com.rensaar.solarlayout.site.domain.Obstacle
import com.rensaar.solarlayout.site.domain.ObstacleId
import com.rensaar.solarlayout.site.domain.Origin
import com.rensaar.solarlayout.site.domain.Plot
import com.rensaar.solarlayout.site.domain.PlotId
import com.rensaar.solarlayout.site.domain.ProjectId
import com.rensaar.solarlayout.site.domain.RevisedSite
import com.rensaar.solarlayout.site.domain.Site
import com.rensaar.solarlayout.site.domain.SiteId
import com.rensaar.solarlayout.site.domain.SiteRevision
import com.rensaar.solarlayout.site.domain.SiteState
import jakarta.persistence.CascadeType
import jakarta.persistence.Column
import jakarta.persistence.Embeddable
import jakarta.persistence.Embedded
import jakarta.persistence.Entity
import jakarta.persistence.EntityManager
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Id
import jakarta.persistence.IdClass
import jakarta.persistence.JoinColumn
import jakarta.persistence.MappedSuperclass
import jakarta.persistence.OneToMany
import jakarta.persistence.OrderBy
import jakarta.persistence.Table
import jakarta.persistence.Version
import org.hibernate.annotations.TenantId
import org.locationtech.jts.geom.Geometry
import org.locationtech.jts.geom.Point
import org.locationtech.jts.geom.Polygon
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.stereotype.Repository
import java.io.Serializable
import java.time.Instant
import java.time.ZoneId
import java.util.UUID
import com.rensaar.solarlayout.sharedkernel.TenantId as OwnerId

/** The site of a project, or one that was removed from it. */
@Entity
@Table(name = "site")
class SiteEntity(
    @Id var id: UUID,
    @TenantId @Column(name = "tenant_id") var tenantId: UUID,
    @Column(name = "project_id") var projectId: UUID,
    @Column(name = "current_revision") var currentRevision: Int,
    // Null until the first insert, as in SiteImportEntity.
    @Version var version: Long?,
    @Embedded var stamp: Stamp,
) {
    @Enumerated(EnumType.STRING)
    var state: SiteState = SiteState.ACTIVE

    fun toDomain() =
        Site(
            id = SiteId(id),
            tenantId = OwnerId(tenantId),
            projectId = ProjectId(projectId),
            state = state,
            currentRevision = currentRevision,
            version = checkNotNull(version) { "A stored site has no version" },
            createdAt = stamp.createdAt,
            updatedAt = stamp.updatedAt,
        )
}

/** The key of a site revision. */
data class SiteRevisionKey(
    var siteId: UUID? = null,
    var number: Int? = null,
) : Serializable {
    companion object {
        private const val serialVersionUID = 1L
    }
}

/** What is measured once, when a revision is made. */
@Embeddable
class MeasuredColumns(
    var centroid: Point,
    @Column(name = "time_zone") var timeZone: String,
    @Column(name = "area_m2") var areaSquareMetres: Double,
    @Column(name = "perimeter_m") var perimeterMetres: Double,
)

/** A revision of a site. A row never changes. Its land is read only when it is asked for. */
@Entity
@Table(name = "site_revision")
@IdClass(SiteRevisionKey::class)
class SiteRevisionEntity(
    @Id @Column(name = "site_id") var siteId: UUID,
    @Id var number: Int,
    @TenantId @Column(name = "tenant_id") var tenantId: UUID,
    @Embedded var measured: MeasuredColumns,
    @Embedded var source: SourceColumns,
) {
    @Column(name = "created_at")
    lateinit var createdAt: Instant

    @Column(name = "created_by")
    lateinit var createdBy: UUID

    @Column(name = "plot_setback_m")
    var plotSetbackMetres: Double? = null

    @OneToMany(cascade = [CascadeType.ALL])
    @JoinColumn(name = "site_id", referencedColumnName = "site_id", insertable = false, updatable = false)
    @JoinColumn(name = "revision", referencedColumnName = "number", insertable = false, updatable = false)
    @OrderBy("place")
    var plots: MutableList<PlotEntity> = mutableListOf()

    @OneToMany(cascade = [CascadeType.ALL])
    @JoinColumn(name = "site_id", referencedColumnName = "site_id", insertable = false, updatable = false)
    @JoinColumn(name = "revision", referencedColumnName = "number", insertable = false, updatable = false)
    @OrderBy("place")
    var obstacles: MutableList<ObstacleEntity> = mutableListOf()

    fun toDomain() =
        SiteRevision(
            siteId = SiteId(siteId),
            number = number,
            plots = plots.map { it.toDomain() },
            obstacles = obstacles.map { it.toDomain() },
            centroid = measured.centroid.toPosition(),
            timeZone = ZoneId.of(measured.timeZone),
            area = Area(measured.areaSquareMetres),
            perimeter = Length(measured.perimeterMetres),
            source = source.toDomain(),
            createdAt = createdAt,
            plotSetback = plotSetbackMetres?.let(::Length),
        )

    fun toSummary() =
        SiteRevisionSummary(
            number = number,
            centroid = measured.centroid.toPosition(),
            timeZone = ZoneId.of(measured.timeZone),
            area = Area(measured.areaSquareMetres),
            perimeter = Length(measured.perimeterMetres),
            source = source.toDomain(),
            createdAt = createdAt,
        )
}

/** The key of a plot or an obstacle in a revision. */
data class LandKey(
    var siteId: UUID? = null,
    var revision: Int? = null,
    var id: UUID? = null,
) : Serializable {
    companion object {
        private const val serialVersionUID = 1L
    }
}

/** The columns that a plot and an obstacle share. */
@MappedSuperclass
abstract class LandRow(
    @Id @Column(name = "site_id") var siteId: UUID,
    @Id var revision: Int,
    @Id var id: UUID,
    var place: Int,
    var name: String,
) {
    @Column(name = "own_setback_m")
    var ownSetbackMetres: Double? = null
}

/** The size of a plot. */
@Embeddable
class SizeColumns(
    @Column(name = "area_m2") var areaSquareMetres: Double,
    @Column(name = "perimeter_m") var perimeterMetres: Double,
)

/** A plot in 1 revision. */
@Entity
@Table(name = "site_plot")
@IdClass(LandKey::class)
class PlotEntity(
    @TenantId @Column(name = "tenant_id") var tenantId: UUID,
    key: LandKey,
    place: Int,
    name: String,
    var shape: Polygon,
    @Embedded var size: SizeColumns,
) : LandRow(checkNotNull(key.siteId), checkNotNull(key.revision), checkNotNull(key.id), place, name) {
    fun toDomain() =
        Plot(
            PlotId(id),
            name,
            shape.toArea(),
            Area(size.areaSquareMetres),
            Length(size.perimeterMetres),
            ownSetbackMetres?.let(::Length),
        )
}

/** The shape of an obstacle, and whether it came from a file or was added by hand. */
@Embeddable
class ShapeColumns(
    @Enumerated(EnumType.STRING) @Column(name = "shape_kind") var kind: ShapeKind,
    @Column(name = "shape") var geometry: Geometry,
    @Enumerated(EnumType.STRING) var origin: Origin,
)

/** An obstacle in 1 revision. */
@Entity
@Table(name = "site_obstacle")
@IdClass(LandKey::class)
class ObstacleEntity(
    @TenantId @Column(name = "tenant_id") var tenantId: UUID,
    key: LandKey,
    place: Int,
    name: String,
    @Embedded var shape: ShapeColumns,
    @Embedded var facts: FactColumns,
) : LandRow(checkNotNull(key.siteId), checkNotNull(key.revision), checkNotNull(key.id), place, name) {
    fun toDomain() =
        Obstacle(
            ObstacleId(id),
            name,
            shape.geometry.toShape(shape.kind),
            facts.toFacts(),
            shape.origin,
            ownSetbackMetres?.let(::Length),
        )
}

interface SiteRows : JpaRepository<SiteEntity, UUID> {
    fun findByIdAndState(
        id: UUID,
        state: SiteState,
    ): SiteEntity?

    fun findByProjectIdAndState(
        projectId: UUID,
        state: SiteState,
    ): SiteEntity?
}

interface SiteRevisionRows : JpaRepository<SiteRevisionEntity, SiteRevisionKey> {
    fun findBySiteIdAndNumber(
        siteId: UUID,
        number: Int,
    ): SiteRevisionEntity?

    fun findBySiteIdOrderByNumberDesc(siteId: UUID): List<SiteRevisionEntity>
}

/** Sites in Postgres. Each change adds a revision row. */
@Repository
class JpaSiteRepository(
    private val rows: SiteRows,
    private val entities: EntityManager,
) : SiteRepository {
    override fun find(id: SiteId) = rows.findByIdAndState(id.uuid, SiteState.ACTIVE)?.toDomain()

    override fun ofProject(projectId: ProjectId) =
        rows.findByProjectIdAndState(projectId.uuid, SiteState.ACTIVE)?.toDomain()

    override fun add(
        revised: RevisedSite,
        by: UserId,
    ) {
        val site = revised.site
        val stamp = Stamp.created(site.createdAt, by).apply { updatedAt = site.updatedAt }
        rows.saveAndFlush(
            SiteEntity(site.id.uuid, site.tenantId.uuid, site.projectId.uuid, site.currentRevision, null, stamp),
        )
        insert(rowOf(revised, by))
    }

    override fun revise(
        revised: RevisedSite,
        by: UserId,
    ): Site {
        val stored = store(revised.site, by)
        insert(rowOf(revised, by))
        return stored
    }

    override fun remove(
        removed: Site,
        by: UserId,
    ) {
        store(removed, by)
    }

    /**
     * Adds a revision's row with its land. A revision is always new: `save`
     * would first read each plot and obstacle, to see whether it is stored.
     */
    private fun insert(row: SiteRevisionEntity) = entities.persist(row)

    private fun store(
        site: Site,
        by: UserId,
    ): Site {
        val row = rows.findById(site.id.uuid).orElseThrow { StaleVersion("${site.id} is gone") }
        if (row.version != site.version) throw StaleVersion("${site.id} is at ${row.version}")
        row.state = site.state
        row.currentRevision = site.currentRevision
        row.stamp.updatedAt = site.updatedAt
        row.stamp.updatedBy = by.uuid
        return rows.saveAndFlush(row).toDomain()
    }

    private fun rowOf(
        revised: RevisedSite,
        by: UserId,
    ): SiteRevisionEntity {
        val revision = revised.revision
        val tenantId = revised.site.tenantId.uuid
        val measured =
            MeasuredColumns(
                revision.centroid.toPoint(),
                revision.timeZone.id,
                revision.area.squareMetres,
                revision.perimeter.metres,
            )
        val source = SourceColumns.of(revision.source)
        val row = SiteRevisionEntity(revision.siteId.uuid, revision.number, tenantId, measured, source)
        row.createdAt = revision.createdAt
        row.createdBy = by.uuid
        row.plotSetbackMetres = revision.plotSetback?.metres
        revision.plots.mapIndexedTo(row.plots) { i, plot ->
            val size = SizeColumns(plot.area.squareMetres, plot.perimeter.metres)
            PlotEntity(tenantId, row.keyOf(plot.id.uuid), i + 1, plot.name, plot.shape.toPolygon(), size)
                .apply { ownSetbackMetres = plot.ownSetback?.metres }
        }
        revision.obstacles.mapIndexedTo(row.obstacles) { i, obstacle ->
            val shape = ShapeColumns(ShapeKind.of(obstacle.shape), obstacle.shape.toGeometry(), obstacle.origin)
            val facts = FactColumns.of(obstacle.facts)
            val own = obstacle.ownSetback?.metres
            ObstacleEntity(tenantId, row.keyOf(obstacle.id.uuid), i + 1, obstacle.name, shape, facts)
                .apply { ownSetbackMetres = own }
        }
        return row
    }

    private fun SiteRevisionEntity.keyOf(id: UUID) = LandKey(siteId, number, id)
}

/** Site revisions in Postgres. */
@Repository
class JpaSiteRevisionRepository(
    private val rows: SiteRevisionRows,
) : SiteRevisionRepository {
    override fun find(
        siteId: SiteId,
        number: Int,
    ) = rows.findBySiteIdAndNumber(siteId.uuid, number)?.toDomain()

    override fun summary(
        siteId: SiteId,
        number: Int,
    ) = rows.findBySiteIdAndNumber(siteId.uuid, number)?.toSummary()

    override fun summaries(siteId: SiteId) = rows.findBySiteIdOrderByNumberDesc(siteId.uuid).map { it.toSummary() }
}
