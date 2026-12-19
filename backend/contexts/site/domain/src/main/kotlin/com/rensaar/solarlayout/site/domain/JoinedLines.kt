package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.Coordinate
import kotlin.math.floor

/** The [places] of the lines that make up 1 outline, in the file's order, and the [outer] boundary they draw. */
internal class JoinedLines(
    val places: List<Int>,
    val outer: AreaShape,
)

/**
 * The outlines that the [lines] of 1 folder draw, joined end to end where
 * their ends meet (A44). At an end where more than 2 lines meet, each line
 * stops, because the file does not say which goes on. A line drawn twice
 * counts once, and both are parts of the outline (A45).
 */
internal fun joinedLines(lines: List<DraftShape>): List<JoinedLines> {
    val plane = LocalPlane.centredOn(lines.map { it.uploaded })
    val ends = LineEnds()
    val drawn =
        lines
            .map { DrawnLine(listOf(it.place), it.uploaded.positions, it.uploaded.positions.map(plane::pointOf), ends) }
            .filter { it.hasLength }
    return Chains(drawn.withoutRepeats()).all.map { chain ->
        JoinedLines(chain.flatMap { it.line.places }.sorted(), AreaShape(boundaryOf(chain)))
    }
}

/** A line of the file, or the same line drawn at each of its [places], from end [from] to end [to]. */
private class DrawnLine(
    val places: List<Int>,
    val positions: List<Position>,
    private val points: List<Coordinate>,
    private val ends: LineEnds,
) {
    val from = ends.at(points.first())
    val to = ends.at(points.last())

    val hasLength get() = from != to || points.any { it.distance(points.first()) > LineEnds.TOUCHING }

    /** Where lines that may be the same lie: they have the same ends, and as many corners. */
    val key get() = Triple(minOf(from, to), maxOf(from, to), points.size)

    fun isSameAs(other: DrawnLine) = touches(other.points) || touches(other.points.asReversed())

    private fun touches(others: List<Coordinate>) =
        points.indices.all { points[it].distance(others[it]) <= LineEnds.TOUCHING }

    fun drawnAlsoAt(more: List<Int>) = DrawnLine(places + more, positions, points, ends)
}

private fun List<DrawnLine>.withoutRepeats(): List<DrawnLine> =
    groupBy { it.key }.values.flatMap { alike ->
        alike.fold(emptyList()) { kept, line ->
            val same = kept.indexOfFirst { it.isSameAs(line) }
            if (same < 0) {
                kept + line
            } else {
                kept.mapIndexed { i, known -> if (i == same) known.drawnAlsoAt(line.places) else known }
            }
        }
    }

/** A [line] as it is walked along in a chain, from its first end or from its last. */
private class Step(
    val line: DrawnLine,
    val from: Int,
) {
    val to = if (from == line.from) line.to else line.from
    val positions get() = if (from == line.from) line.positions else line.positions.asReversed()
}

/** The [lines] in chains: each runs on through an end where exactly 2 lines meet. */
private class Chains(
    lines: List<DrawnLine>,
) {
    private val atEnd: Map<Int, List<DrawnLine>> =
        lines.flatMap { listOf(it.from to it, it.to to it) }.groupBy({ it.first }, { it.second })
    private val walked = mutableSetOf<DrawnLine>()

    /** First the chains between 2 ends where a chain stops, then the lines left, which close on themselves. */
    val all: List<List<Step>> =
        atEnd.filterValues { it.size != 2 }.flatMap { (end, lines) -> lines.mapNotNull { chainFrom(end, it) } } +
            lines.mapNotNull { chainFrom(it.from, it) }

    private fun chainFrom(
        end: Int,
        first: DrawnLine,
    ): List<Step>? {
        if (first in walked) return null
        return generateSequence(Step(first, end)) { step ->
            atEnd
                .getValue(step.to)
                .takeIf { it.size == 2 }
                ?.firstOrNull { it !in walked }
                ?.let { Step(it, step.to) }
        }.onEach { walked += it.line }.toList()
    }
}

/** The positions along a [chain]. One that ends where it starts is closed on its first position. */
private fun boundaryOf(chain: List<Step>): List<Position> {
    val along = chain.first().positions + chain.drop(1).flatMap { it.positions.drop(1) }
    return if (chain.first().from == chain.last().to) along.dropLast(1) + along.first() else along
}

/** Numbers the ends of lines. Ends at most 1 mm apart are 1 end (A44). */
internal class LineEnds {
    private val squares = mutableMapOf<Pair<Double, Double>, MutableList<Pair<Coordinate, Int>>>()
    private var count = 0

    /** The number of the end at [point]. */
    fun at(point: Coordinate): Int = near(point) ?: add(point)

    private fun add(point: Coordinate): Int {
        squares.getOrPut(squareOf(point), ::mutableListOf) += point to count
        return count++
    }

    /** An end within 1 mm lies in the same square of 1 mm, or in 1 beside it. */
    private fun near(point: Coordinate): Int? {
        val (x, y) = squareOf(point)
        return STEPS
            .flatMap { east -> STEPS.flatMap { north -> squares[x + east to y + north].orEmpty() } }
            .filter { (end, _) -> end.distance(point) <= TOUCHING }
            .minByOrNull { (end, _) -> end.distance(point) }
            ?.second
    }

    private fun squareOf(point: Coordinate) = floor(point.x / TOUCHING) to floor(point.y / TOUCHING)

    companion object {
        /** How far apart the ends of 2 lines that meet may lie, in metres. */
        const val TOUCHING = 0.001
        private val STEPS = listOf(-1, 0, 1)
    }
}
