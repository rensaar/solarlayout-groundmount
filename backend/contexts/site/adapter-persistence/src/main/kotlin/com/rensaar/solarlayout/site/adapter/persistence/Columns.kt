package com.rensaar.solarlayout.site.adapter.persistence

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.UserId
import com.rensaar.solarlayout.sharedkernel.Voltage
import com.rensaar.solarlayout.site.domain.Area
import com.rensaar.solarlayout.site.domain.AreaShape
import com.rensaar.solarlayout.site.domain.Defect
import com.rensaar.solarlayout.site.domain.DefectKind
import com.rensaar.solarlayout.site.domain.DefectState
import com.rensaar.solarlayout.site.domain.DraftFacts
import com.rensaar.solarlayout.site.domain.DraftShape
import com.rensaar.solarlayout.site.domain.LandId
import com.rensaar.solarlayout.site.domain.LineCurrent
import com.rensaar.solarlayout.site.domain.LineShape
import com.rensaar.solarlayout.site.domain.Mark
import com.rensaar.solarlayout.site.domain.Match
import com.rensaar.solarlayout.site.domain.NotShown
import com.rensaar.solarlayout.site.domain.NotShownKind
import com.rensaar.solarlayout.site.domain.ObstacleFacts
import com.rensaar.solarlayout.site.domain.ObstacleId
import com.rensaar.solarlayout.site.domain.ObstacleKind
import com.rensaar.solarlayout.site.domain.ObstacleType
import com.rensaar.solarlayout.site.domain.OriginalFile
import com.rensaar.solarlayout.site.domain.OtherReason
import com.rensaar.solarlayout.site.domain.PlotId
import com.rensaar.solarlayout.site.domain.PointShape
import com.rensaar.solarlayout.site.domain.Position
import com.rensaar.solarlayout.site.domain.Shape
import com.rensaar.solarlayout.site.domain.Source
import com.rensaar.solarlayout.site.domain.SuggestedOutline
import jakarta.persistence.Column
import jakarta.persistence.Embeddable
import jakarta.persistence.Embedded
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

/** The kinds of shape. A stored geometry alone cannot tell a line with 1 position from a point. */
enum class ShapeKind {
    POINT,
    LINE,
    AREA,
    ;

    companion object {
        fun of(shape: Shape) =
            when (shape) {
                is PointShape -> POINT
                is LineShape -> LINE
                is AreaShape -> AREA
            }
    }
}

/** Where the land came from, in a revision and in an import. */
@Embeddable
class SourceColumns(
    @Column(name = "source_date") var date: Instant,
    @Column(name = "source_added_by") var addedBy: UUID,
    @Column(name = "edited_from") var editedFrom: Int?,
    @Embedded var survey: SurveyColumns?,
    @Embedded var file: FileColumns?,
) {
    fun toDomain() =
        Source(
            date = date,
            addedBy = UserId(addedBy),
            file = file?.toDomain(),
            editedFrom = editedFrom,
            coordinateSystem = survey?.coordinateSystem,
            accuracy = survey?.accuracyMetres?.let(::Length),
            surveyDate = survey?.date,
        )

    companion object {
        fun of(source: Source) =
            SourceColumns(
                source.date,
                source.addedBy.uuid,
                source.editedFrom,
                SurveyColumns(source.coordinateSystem, source.accuracy?.metres, source.surveyDate),
                source.file?.let(FileColumns::of),
            )
    }
}

/** What is known of the survey. */
@Embeddable
class SurveyColumns(
    @Column(name = "coordinate_system") var coordinateSystem: String?,
    @Column(name = "accuracy_m") var accuracyMetres: Double?,
    @Column(name = "survey_date") var date: LocalDate?,
)

/** The original file. */
@Embeddable
class FileColumns(
    @Column(name = "file_name") var name: String,
    @Column(name = "file_sha256") var sha256: String,
    @Column(name = "file_size_bytes") var sizeBytes: Long,
    @Column(name = "file_type") var type: String,
) {
    fun toDomain() = OriginalFile(name, sha256, sizeBytes, type)

    companion object {
        fun of(file: OriginalFile) = FileColumns(file.name, file.checksum, file.sizeInBytes, file.type)
    }
}

/** What is known of an obstacle. In a draft, each may be missing. */
@Embeddable
class FactColumns(
    @Enumerated(EnumType.STRING) @Column(name = "obstacle_kind") var kind: ObstacleKind?,
    @Column(name = "line_voltage_v") var lineVoltageVolts: Double?,
    @Enumerated(EnumType.STRING) @Column(name = "line_current") var lineCurrent: LineCurrent?,
    @Column(name = "height_m") var heightMetres: Double?,
    @Column(name = "width_m") var widthMetres: Double?,
    @Column(name = "canopy_width_m") var canopyWidthMetres: Double?,
) {
    private val type get() = kind?.let { ObstacleType.of(it, lineVoltageVolts?.let(::Voltage), lineCurrent) }
    private val height get() = heightMetres?.let(::Length)
    private val width get() = widthMetres?.let(::Length)
    private val canopyWidth get() = canopyWidthMetres?.let(::Length)

    /** The facts of a confirmed obstacle, which has a type. */
    fun toFacts() = ObstacleFacts(checkNotNull(type), height, width, canopyWidth)

    fun toDraftFacts() = DraftFacts(type, height, width, canopyWidth)

    companion object {
        fun of(facts: ObstacleFacts) = of(facts.type, facts.height, facts.width, facts.canopyWidth)

        fun of(shape: DraftShape) = of(shape.type, shape.height, shape.width, shape.canopyWidth)

        private fun of(
            type: ObstacleType?,
            height: Length?,
            width: Length?,
            canopyWidth: Length?,
        ) = FactColumns(
            type?.kind,
            type?.lineVoltage?.volts,
            type?.lineCurrent,
            height?.metres,
            width?.metres,
            canopyWidth?.metres,
        )
    }
}

/** The plot's or obstacle's ID from a row, where its mark says which of the 2 it is. */
internal fun landIdOf(
    mark: Mark,
    id: UUID,
): LandId = if (mark == Mark.PLOT) PlotId(id) else ObstacleId(id)

internal fun LandId.markOfRow() = if (this is PlotId) Mark.PLOT else Mark.OBSTACLE

/** The plot or obstacle that a draft shape replaces. */
@Embeddable
class MatchColumns(
    @Enumerated(EnumType.STRING) @Column(name = "match_mark") var mark: Mark,
    @Column(name = "match_id") var id: UUID,
) {
    fun toDomain() = Match(landIdOf(mark, id))

    companion object {
        fun of(match: Match) = MatchColumns(match.id.markOfRow(), match.id.uuid)
    }
}

/** A defect as JSON. The quantities are in SI units. */
@Embeddable
data class DefectJson(
    @Enumerated(EnumType.STRING) var kind: DefectKind,
    @Enumerated(EnumType.STRING) var state: DefectState,
    var gapMetres: Double?,
    var loopSquareMetres: Double?,
    var outsideSquareMetres: Double?,
    @Enumerated(EnumType.STRING) var reason: OtherReason? = null,
    var longitude: Double? = null,
    var latitude: Double? = null,
) {
    fun toDomain() =
        Defect(
            kind,
            state,
            gapMetres?.let(::Length),
            loopSquareMetres?.let(::Area),
            outsideSquareMetres?.let(::Area),
            reason,
            longitude?.let { east -> latitude?.let { north -> Position(east, north) } },
        )

    companion object {
        fun of(defect: Defect) =
            DefectJson(
                defect.kind,
                defect.state,
                defect.gap?.metres,
                defect.loop?.squareMetres,
                defect.outside?.squareMetres,
                defect.reason,
                defect.location?.longitude,
                defect.location?.latitude,
            )
    }
}

/** Something in a file that is not shown, as JSON. */
@Embeddable
data class NotShownJson(
    @Enumerated(EnumType.STRING) var kind: NotShownKind,
    var name: String?,
) {
    fun toDomain() = NotShown(kind, name)

    companion object {
        fun of(notShown: NotShown) = NotShownJson(notShown.kind, notShown.name)
    }
}

/** An outline that the draft suggests as a plot, as JSON. Its shape is that of its places. */
@Embeddable
data class SuggestedOutlineJson(
    var name: String?,
    var folder: List<String>,
    var places: List<Int>,
    var squareMetres: Double,
    /** Absent in a draft from before obstacles were enclosed. */
    var enclosed: List<Int>? = null,
) {
    fun toDomain() = SuggestedOutline(name, folder, places, Area(squareMetres), enclosed.orEmpty())

    companion object {
        fun of(outline: SuggestedOutline) =
            SuggestedOutlineJson(
                outline.name,
                outline.folder,
                outline.places,
                outline.area.squareMetres,
                outline.enclosed.ifEmpty { null },
            )
    }
}
