package com.rensaar.solarlayout.site.adapter.persistence

import com.fasterxml.jackson.annotation.JsonInclude
import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.Voltage
import com.rensaar.solarlayout.site.domain.AreaShape
import com.rensaar.solarlayout.site.domain.BeforeAndAfter
import com.rensaar.solarlayout.site.domain.CheckedBoundary
import com.rensaar.solarlayout.site.domain.DraftFacts
import com.rensaar.solarlayout.site.domain.DraftShape
import com.rensaar.solarlayout.site.domain.LineCurrent
import com.rensaar.solarlayout.site.domain.LineShape
import com.rensaar.solarlayout.site.domain.Mark
import com.rensaar.solarlayout.site.domain.Match
import com.rensaar.solarlayout.site.domain.ObstacleKind
import com.rensaar.solarlayout.site.domain.ObstacleType
import com.rensaar.solarlayout.site.domain.Origin
import com.rensaar.solarlayout.site.domain.PointShape
import com.rensaar.solarlayout.site.domain.Position
import com.rensaar.solarlayout.site.domain.Question
import com.rensaar.solarlayout.site.domain.Shape
import com.rensaar.solarlayout.site.domain.ShapeChange
import com.rensaar.solarlayout.site.domain.SharedLandAnswer
import com.rensaar.solarlayout.site.domain.draftFacts
import com.rensaar.solarlayout.site.domain.withFacts
import java.util.UUID

// What a change touched, as JSON (DraftChanges.kt). A value that was not
// touched is left out, so that a change of thousands of shapes stays small.

/**
 * A class that is stored as JSON inside another. The build gives it the
 * constructor without values that reading needs (build.gradle.kts). Unlike an
 * Embeddable, it may hold lists of other such classes.
 */
internal annotation class JsonDocument

/** What a change did to 1 shape. Each list holds 2 values: before and after. */
@JsonInclude(JsonInclude.Include.NON_NULL)
@JsonDocument
data class ShapeChangeJson(
    var place: Int,
    var name: List<String?>?,
    var mark: List<Mark?>?,
    var facts: List<FactsJson>?,
    var boundary: List<BoundaryJson>?,
    var match: List<MatchJson?>?,
    var redrawn: List<ShapeJson?>?,
    var ownSetbackMetres: List<Double?>?,
) {
    fun toDomain() =
        ShapeChange(
            place = place,
            name = name?.toDomain { it },
            mark = mark?.toDomain { it },
            facts = facts?.toDomain { it.toDomain() },
            boundary = boundary?.toDomain { it.toDomain() },
            match = match?.toDomain { it?.toDomain() },
            redrawn = redrawn?.toDomain { it?.toDomain() },
            ownSetback = ownSetbackMetres?.toDomain { it?.let(::Length) },
        )

    companion object {
        fun of(change: ShapeChange) =
            ShapeChangeJson(
                place = change.place,
                name = change.name?.toJson { it },
                mark = change.mark?.toJson { it },
                facts = change.facts?.toJson(FactsJson::of),
                boundary = change.boundary?.toJson(BoundaryJson::of),
                match = change.match?.toJson { it?.let(MatchJson::of) },
                redrawn = change.redrawn?.toJson { it?.let(ShapeJson::of) },
                ownSetbackMetres = change.ownSetback?.toJson { it?.metres },
            )
    }
}

private fun <T, J> BeforeAndAfter<T>.toJson(of: (T) -> J): List<J> = listOf(of(before), of(after))

private fun <J, T> List<J>.toDomain(of: (J) -> T): BeforeAndAfter<T> = BeforeAndAfter(of(first()), of(last()))

@JsonInclude(JsonInclude.Include.NON_NULL)
@JsonDocument
data class FactsJson(
    var kind: ObstacleKind?,
    var lineVoltageVolts: Double?,
    var lineCurrent: LineCurrent?,
    var heightMetres: Double?,
    var widthMetres: Double?,
    var canopyWidthMetres: Double?,
) {
    fun toDomain() =
        DraftFacts(
            type = kind?.let { ObstacleType.of(it, lineVoltageVolts?.let(::Voltage), lineCurrent) },
            height = heightMetres?.let(::Length),
            width = widthMetres?.let(::Length),
            canopyWidth = canopyWidthMetres?.let(::Length),
        )

    companion object {
        fun of(facts: DraftFacts) =
            FactsJson(
                facts.type?.kind,
                facts.type?.lineVoltage?.volts,
                facts.type?.lineCurrent,
                facts.height?.metres,
                facts.width?.metres,
                facts.canopyWidth?.metres,
            )
    }
}

/** The boundaries of an area, the outer one first, each as longitude, latitude, longitude and so on. */
private fun AreaShape.toNumbers() = boundaries.map(::numbersOf)

private fun numbersOf(positions: List<Position>) = positions.flatMap { listOf(it.longitude, it.latitude) }

private fun List<List<Double>>.toPositions() =
    map { numbers -> numbers.chunked(2) { (longitude, latitude) -> Position(longitude, latitude) } }

private fun List<List<Double>>.toArea() = toPositions().let { AreaShape(it.first(), it.drop(1)) }

/** A shape of any [kind]. A point or a line has 1 list of positions, and an area has 1 for each boundary. */
@JsonDocument
data class ShapeJson(
    var kind: ShapeKind,
    var positions: List<List<Double>>,
) {
    fun toDomain(): Shape =
        when (kind) {
            ShapeKind.POINT -> PointShape(positions.toPositions().single().single())
            ShapeKind.LINE -> LineShape(positions.toPositions().single())
            ShapeKind.AREA -> positions.toArea()
        }

    companion object {
        fun of(shape: Shape) =
            ShapeJson(
                ShapeKind.of(shape),
                if (shape is AreaShape) shape.toNumbers() else listOf(numbersOf(shape.positions)),
            )
    }
}

@JsonInclude(JsonInclude.Include.NON_NULL)
@JsonDocument
data class BoundaryJson(
    var repaired: List<List<Double>>?,
    var defects: List<DefectJson>,
) {
    fun toDomain() = CheckedBoundary(repaired?.toArea(), defects.map { it.toDomain() })

    companion object {
        fun of(boundary: CheckedBoundary) =
            BoundaryJson(boundary.repaired?.toNumbers(), boundary.defects.map(DefectJson::of))
    }
}

@JsonDocument
data class MatchJson(
    var mark: Mark,
    var id: UUID,
) {
    fun toDomain() = Match(landIdOf(mark, id))

    companion object {
        fun of(match: Match) = MatchJson(match.id.markOfRow(), match.id.uuid)
    }
}

/** A shape that a change added, which no file holds: a joined plot, or an obstacle added by hand. */
@JsonInclude(JsonInclude.Include.NON_NULL)
@JsonDocument
data class AddedShapeJson(
    var place: Int,
    var name: String?,
    var folder: List<String>,
    var kind: ShapeKind,
    var origin: Origin,
    var boundaries: List<List<Double>>,
    var joinedFrom: List<Int>,
    var mark: Mark?,
    var facts: FactsJson,
    var boundary: BoundaryJson,
    var match: MatchJson?,
    var ownSetbackMetres: Double?,
) {
    fun toDomain(): DraftShape {
        val checked = boundary.toDomain()
        return DraftShape(
            place = place,
            name = name,
            folder = folder,
            uploaded = ShapeJson(kind, boundaries).toDomain(),
            origin = origin,
            joinedFrom = joinedFrom,
            repaired = checked.repaired,
            defects = checked.defects,
            mark = mark,
            match = match?.toDomain(),
            ownSetback = ownSetbackMetres?.let(::Length),
        ).withFacts(facts.toDomain())
    }

    companion object {
        fun of(shape: DraftShape): AddedShapeJson {
            val uploaded = ShapeJson.of(shape.uploaded)
            return AddedShapeJson(
                place = shape.place,
                name = shape.name,
                folder = shape.folder,
                kind = uploaded.kind,
                origin = shape.origin,
                boundaries = uploaded.positions,
                joinedFrom = shape.joinedFrom,
                mark = shape.mark,
                facts = FactsJson.of(shape.draftFacts),
                boundary = BoundaryJson.of(CheckedBoundary(shape.repaired, shape.defects)),
                match = shape.match?.let(MatchJson::of),
                ownSetbackMetres = shape.ownSetback?.metres,
            )
        }
    }
}

/** A question that the user answered: about the defects of the obstacle at this [place]. */
@JsonDocument
data class QuestionJson(
    var place: Int,
) {
    fun toDomain() = Question(place)

    companion object {
        fun of(question: Question) = QuestionJson(question.place)
    }
}

/** The user's answer for 2 plots: the 1 at place [keeper] keeps the land that it shares with the [other]. */
@JsonDocument
data class SharedLandAnswerJson(
    var keeper: Int,
    var other: Int,
) {
    fun toDomain() = SharedLandAnswer(keeper, other)

    companion object {
        fun of(answer: SharedLandAnswer) = SharedLandAnswerJson(answer.keeper, answer.other)
    }
}
