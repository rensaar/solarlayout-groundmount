package com.rensaar.solarlayout.site.adapter.persistence

import com.rensaar.solarlayout.application.Page
import com.rensaar.solarlayout.application.PageRequest
import com.rensaar.solarlayout.application.StaleVersion
import com.rensaar.solarlayout.application.StorageKey
import com.rensaar.solarlayout.persistence.Stamp
import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.UserId
import com.rensaar.solarlayout.site.application.SiteImportOverview
import com.rensaar.solarlayout.site.application.SiteImportRepository
import com.rensaar.solarlayout.site.domain.DraftFacts
import com.rensaar.solarlayout.site.domain.DraftShape
import com.rensaar.solarlayout.site.domain.ImportState
import com.rensaar.solarlayout.site.domain.Mark
import com.rensaar.solarlayout.site.domain.Origin
import com.rensaar.solarlayout.site.domain.ProjectId
import com.rensaar.solarlayout.site.domain.SiteId
import com.rensaar.solarlayout.site.domain.SiteImport
import com.rensaar.solarlayout.site.domain.SiteImportId
import com.rensaar.solarlayout.site.domain.withFacts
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
import jakarta.persistence.LockModeType
import jakarta.persistence.OneToMany
import jakarta.persistence.OptimisticLockException
import jakarta.persistence.OrderBy
import jakarta.persistence.Table
import jakarta.persistence.Version
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.annotations.TenantId
import org.hibernate.type.SqlTypes
import org.locationtech.jts.geom.Geometry
import org.springframework.data.domain.Limit
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.stereotype.Repository
import java.io.Serializable
import java.util.UUID
import com.rensaar.solarlayout.sharedkernel.TenantId as OwnerId

/**
 * What an import is for: a project, and the revision that was current when it
 * started. With a file, it also says whether that is for different land.
 */
@Embeddable
class StartColumns(
    @Column(name = "project_id") var projectId: UUID,
    @Column(name = "site_id") var siteId: UUID?,
    @Column(name = "started_from") var startedFrom: Int?,
    @Column(name = "different_land") var differentLand: Boolean?,
)

/** A site import. Its shapes are read only when they are asked for. */
@Entity
@Table(name = "site_import")
class SiteImportEntity(
    @Id var id: UUID,
    @TenantId @Column(name = "tenant_id") var tenantId: UUID,
    @Embedded var start: StartColumns,
    @Embedded var source: SourceColumns,
    @Column(name = "file_key") var fileKey: String?,
    @Embedded var stamp: Stamp,
) {
    @Enumerated(EnumType.STRING)
    lateinit var state: ImportState

    @JdbcTypeCode(SqlTypes.JSON_ARRAY)
    @Column(name = "not_shown")
    var notShown: List<NotShownJson> = emptyList()

    @JdbcTypeCode(SqlTypes.JSON_ARRAY)
    @Column(name = "suggested_outlines")
    var suggestedOutlines: List<SuggestedOutlineJson> = emptyList()

    @Column(name = "obstacles_checked")
    var obstaclesChecked: Boolean = false

    @Column(name = "plot_setback_m")
    var plotSetbackMetres: Double? = null

    @JdbcTypeCode(SqlTypes.JSON)
    var answered: List<QuestionJson> = emptyList()

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "shared_land_answers")
    var sharedLandAnswers: List<SharedLandAnswerJson> = emptyList()

    // Null until the first insert, so Spring Data persists a new import
    // instead of merging it; Hibernate then starts it at 0.
    @Version var version: Long? = null

    // Undoing a joined plot removes its row.
    @OneToMany(cascade = [CascadeType.ALL], orphanRemoval = true)
    @JoinColumn(name = "import_id", insertable = false, updatable = false)
    @OrderBy("place")
    var shapes: MutableList<DraftShapeEntity> = mutableListOf()

    @OneToMany(cascade = [CascadeType.ALL], orphanRemoval = true)
    @JoinColumn(name = "import_id", insertable = false, updatable = false)
    @OrderBy("number")
    var changes: MutableList<DraftChangeEntity> = mutableListOf()

    /** Sets what a review can change, apart from the shapes and the changes. */
    fun set(import: SiteImport) {
        state = import.state
        suggestedOutlines = import.suggestedOutlines.map(SuggestedOutlineJson::of)
        obstaclesChecked = import.obstaclesChecked
        plotSetbackMetres = import.plotSetback?.metres
        answered = import.answered.map(QuestionJson::of)
        sharedLandAnswers = import.sharedLandAnswers.map(SharedLandAnswerJson::of)
    }

    fun toDomain() =
        SiteImport(
            id = SiteImportId(id),
            tenantId = OwnerId(tenantId),
            projectId = ProjectId(start.projectId),
            siteId = start.siteId?.let(::SiteId),
            startedFrom = start.startedFrom,
            shapes = shapes.map { it.toDomain() },
            notShown = notShown.map { it.toDomain() },
            source = source.toDomain(),
            state = state,
            version = storedVersion(),
            createdAt = stamp.createdAt,
            updatedAt = stamp.updatedAt,
            suggestedOutlines = suggestedOutlines.map { it.toDomain() },
            obstaclesChecked = obstaclesChecked,
            answered = answered.map { it.toDomain() }.toSet(),
            differentLand = start.differentLand,
            plotSetback = plotSetbackMetres?.let(::Length),
            sharedLandAnswers = sharedLandAnswers.map { it.toDomain() },
            changes = changes.map { it.toDomain() },
        )

    fun toOverview() =
        SiteImportOverview(
            id = SiteImportId(id),
            projectId = ProjectId(start.projectId),
            siteId = start.siteId?.let(::SiteId),
            startedFrom = start.startedFrom,
            state = state,
            source = source.toDomain(),
            version = storedVersion(),
            createdAt = stamp.createdAt,
            updatedAt = stamp.updatedAt,
        )

    fun storedVersion() = checkNotNull(version) { "A stored import has no version" }
}

/** The key of a draft shape: its import and its place in the file's order. */
data class DraftShapeKey(
    var importId: UUID? = null,
    var place: Int? = null,
) : Serializable {
    companion object {
        private const val serialVersionUID = 1L
    }
}

/**
 * What the draft got a shape as: from a file or a revision, joined, or first drawn. It never
 * changes, so a change to a shape does not send it to the database again.
 */
@Embeddable
class UploadedColumns(
    @Column(updatable = false) var folder: List<String>,
    @Enumerated(EnumType.STRING) @Column(name = "shape_kind", updatable = false) var kind: ShapeKind,
    @Column(name = "uploaded", updatable = false) var geometry: Geometry,
    @Column(name = "area_in_file", updatable = false) var areaInFile: String?,
    @Column(name = "joined_from", updatable = false) var joinedFrom: List<Int>,
    @Enumerated(EnumType.STRING) @Column(updatable = false) var origin: Origin,
)

/** The shape that the user drew in its place. */
@Embeddable
class RedrawnColumns(
    @Enumerated(EnumType.STRING) @Column(name = "redrawn_kind") var kind: ShapeKind,
    @Column(name = "redrawn") var geometry: Geometry,
)

/** A shape of a draft. */
@Entity
@Table(name = "site_draft_shape")
@IdClass(DraftShapeKey::class)
class DraftShapeEntity(
    @Id @Column(name = "import_id") var importId: UUID,
    @Id var place: Int,
    @TenantId @Column(name = "tenant_id") var tenantId: UUID,
    @Embedded var uploaded: UploadedColumns,
) {
    var name: String? = null

    @Column(name = "name_in_file", updatable = false)
    var nameInFile: String? = null

    var repaired: Geometry? = null

    @JdbcTypeCode(SqlTypes.JSON_ARRAY)
    var defects: List<DefectJson> = emptyList()

    @Enumerated(EnumType.STRING)
    @Column(name = "shape_mark")
    var mark: Mark? = null

    @Embedded
    var facts: FactColumns? = null

    @Embedded
    var match: MatchColumns? = null

    @Embedded
    var redrawn: RedrawnColumns? = null

    @Column(name = "own_setback_m")
    var ownSetbackMetres: Double? = null

    /** Sets what a review can change. */
    fun set(shape: DraftShape) {
        name = shape.name
        repaired = shape.repaired?.toGeometry()
        defects = shape.defects.map(DefectJson::of)
        mark = shape.mark
        facts = FactColumns.of(shape)
        match = shape.match?.let(MatchColumns::of)
        redrawn = shape.redrawn?.let { RedrawnColumns(ShapeKind.of(it), it.toGeometry()) }
        ownSetbackMetres = shape.ownSetback?.metres
    }

    fun toDomain() =
        DraftShape(
            place = place,
            name = name,
            folder = uploaded.folder,
            uploaded = uploaded.geometry.toShape(uploaded.kind),
            areaInFile = uploaded.areaInFile,
            joinedFrom = uploaded.joinedFrom,
            repaired = repaired?.toArea(),
            defects = defects.map { it.toDomain() },
            mark = mark,
            match = match?.toDomain(),
            origin = uploaded.origin,
            nameInFile = nameInFile,
            redrawn = redrawn?.let { it.geometry.toShape(it.kind) },
            ownSetback = ownSetbackMetres?.let(::Length),
        ).withFacts(facts?.toDraftFacts() ?: DraftFacts(type = null))

    companion object {
        fun of(
            import: SiteImport,
            shape: DraftShape,
        ): DraftShapeEntity {
            val uploaded =
                UploadedColumns(
                    shape.folder,
                    ShapeKind.of(shape.uploaded),
                    shape.uploaded.toGeometry(),
                    shape.areaInFile,
                    shape.joinedFrom,
                    shape.origin,
                )
            return DraftShapeEntity(import.id.uuid, shape.place, import.tenantId.uuid, uploaded).apply {
                nameInFile = shape.nameInFile
                set(shape)
            }
        }
    }
}

interface SiteImportRows : JpaRepository<SiteImportEntity, UUID> {
    fun findByStartProjectIdAndStateInOrderByIdDesc(
        projectId: UUID,
        states: Collection<ImportState>,
        limit: Limit,
    ): List<SiteImportEntity>

    fun findByStartProjectIdAndStateInAndIdLessThanOrderByIdDesc(
        projectId: UUID,
        states: Collection<ImportState>,
        id: UUID,
        limit: Limit,
    ): List<SiteImportEntity>

    fun findByStartProjectIdAndState(
        projectId: UUID,
        state: ImportState,
    ): SiteImportEntity?

    fun findFirstBySourceFileSha256OrderByIdDesc(sha256: String): SiteImportEntity?
}

/** Site imports and their shapes in Postgres. */
@Repository
class JpaSiteImportRepository(
    private val rows: SiteImportRows,
    private val entities: EntityManager,
) : SiteImportRepository {
    override fun find(id: SiteImportId) = rows.findById(id.uuid).orElse(null)?.toDomain()

    override fun overview(id: SiteImportId) = rows.findById(id.uuid).orElse(null)?.toOverview()

    override fun page(
        projectId: ProjectId,
        state: ImportState?,
        request: PageRequest,
    ): Page<SiteImportOverview> {
        // 1 row more than the page: it only says whether more follow.
        val limit = Limit.of(request.limit + 1)
        val project = projectId.uuid
        val states = state?.let(::listOf) ?: ImportState.entries
        val found =
            request.after
                ?.let { rows.findByStartProjectIdAndStateInAndIdLessThanOrderByIdDesc(project, states, it, limit) }
                ?: rows.findByStartProjectIdAndStateInOrderByIdDesc(project, states, limit)
        return Page.of(found.map { it.toOverview() }, request.limit)
    }

    override fun inProgress(projectId: ProjectId) =
        rows.findByStartProjectIdAndState(projectId.uuid, ImportState.DRAFT)?.let { SiteImportId(it.id) }

    override fun add(
        import: SiteImport,
        file: StorageKey?,
        by: UserId,
    ) {
        val row =
            SiteImportEntity(
                id = import.id.uuid,
                tenantId = import.tenantId.uuid,
                start =
                    StartColumns(
                        import.projectId.uuid,
                        import.siteId?.uuid,
                        import.startedFrom,
                        import.differentLand,
                    ),
                source = SourceColumns.of(import.source),
                fileKey = file?.value,
                stamp = Stamp.created(import.createdAt, by).apply { updatedAt = import.updatedAt },
            )
        row.set(import)
        row.notShown = import.notShown.map(NotShownJson::of)
        import.shapes.mapTo(row.shapes) { DraftShapeEntity.of(import, it) }
        row.storeChanges(import)
        rows.save(row)
    }

    override fun replace(
        import: SiteImport,
        by: UserId,
    ): SiteImport {
        val row = rows.findById(import.id.uuid).orElseThrow { StaleVersion("${import.id} is gone") }
        if (row.version != import.version) throw StaleVersion("${import.id} is at ${row.version}")
        lock(row)
        row.set(import)
        row.stamp.updatedAt = import.updatedAt
        row.stamp.updatedBy = by.uuid
        row.storeChanges(import)
        val places = import.shapes.map { it.place }.toSet()
        row.shapes.removeIf { it.place !in places }
        val stored = row.shapes.associateBy { it.place }
        for (shape in import.shapes) {
            val shapeRow = stored[shape.place]
            // Most changes are to a few shapes, of up to thousands.
            if (shapeRow == null) row.shapes += DraftShapeEntity.of(import, shape)
            if (shapeRow != null && shapeRow.toDomain() != shape) shapeRow.set(shape)
        }
        return import.copy(version = rows.saveAndFlush(row).storedVersion())
    }

    /**
     * Waits for a change that another request is about to commit, and fails when it changed the version. Without the
     * lock, the new rows of both changes would meet before their versions do, and break a key.
     */
    private fun lock(row: SiteImportEntity) {
        try {
            entities.lock(row, LockModeType.PESSIMISTIC_WRITE)
        } catch (e: OptimisticLockException) {
            throw StaleVersion("${SiteImportId(row.id)} changed at the same moment", e)
        }
    }

    /** Stores each change under its number, and removes the rows that are left over. */
    private fun SiteImportEntity.storeChanges(import: SiteImport) {
        val made = import.changes
        changes.removeIf { it.number > made.size }
        val stored = changes.associateBy { it.number }
        made.forEachIndexed { index, change ->
            val changeRow = stored[index + 1]
            if (changeRow == null) changes += DraftChangeEntity.of(import, index + 1, change)
            if (changeRow != null && changeRow.toDomain() != change) changeRow.set(change)
        }
    }

    override fun originalFile(checksum: String) =
        rows.findFirstBySourceFileSha256OrderByIdDesc(checksum)?.fileKey?.let(::StorageKey)
}
