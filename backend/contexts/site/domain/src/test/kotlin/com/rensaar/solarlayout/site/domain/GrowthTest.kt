package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.site.domain.Drawn.names
import com.rensaar.solarlayout.site.domain.Drawn.now
import com.rensaar.solarlayout.site.domain.Drawn.point
import com.rensaar.solarlayout.site.domain.Drawn.rectangle
import com.sun.management.ThreadMXBean
import io.kotest.matchers.comparables.shouldBeLessThan
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Tag
import org.junit.jupiter.api.Test
import java.lang.management.ManagementFactory

/**
 * Twice the shapes take at most 2.5 times the work, counted as the bytes
 * allocated (docs/how-to/keep-geometry-fast.md). That uses no clock, but 1 count
 * is not enough: once code is hot, the compiler removes some of its
 * allocations, and the same work then takes as little as half the bytes. When that
 * happens depends on how busy the machine is. So each size is counted
 * [ROUNDS] times, and the least counts are compared.
 */
@Tag("stress")
class GrowthTest {
    /** The last result, so that the work is not optimised away. */
    private var kept: Any? = null
    private val suggestions = SiteSuggestions(ObstacleWords(ObstacleWordList.words), SetbackRules(Setbacks.table))

    @Test
    fun `naming the marked shapes grows with their number`() {
        growthOf { size ->
            val draft = Drawn.draft(List(size) { UploadedShape(null, emptyList(), point(it, 0)) })
            val all = Selection.Places((1..size).toSet())
            ({ draft.mark(all, Mark.OBSTACLE, names, now).also { it[size].name shouldBe "Obstacle $size" } })
        } shouldBeLessThan MOST
    }

    @Test
    fun `finding the obstacles near a plot grows with the shapes and the corners`() {
        growthOf { size ->
            val rooms = List(size) { UploadedShape("Room $it", emptyList(), point(it % WIDTH, -10)) }
            val draft = Drawn.draft(rooms + UploadedShape("Land", emptyList(), plotOf(size)))
            val marked = draft.mark(Selection.Places(size + 1), Mark.PLOT, names, now)
            ({ suggestions.obstaclesOf(marked).also { it.size shouldBe size } })
        } shouldBeLessThan MOST
    }

    @Test
    fun `comparing the matched shapes with the site grows with their number`() {
        growthOf { size ->
            val trees =
                List(size) {
                    val shape = point(it, 1)
                    ConfirmedObstacle(null, "Tree $it", shape, Drawn.facts(ObstacleKind.TREE, shape))
                }
            val site = Drawn.newSite(Drawn.land(plotOf(1), obstacles = trees)).revision
            val draft = Drawn.edit(site)
            ({ draft.shapes.matchDistances(site).also { it.size shouldBe size } })
        } shouldBeLessThan MOST
    }

    @Test
    fun `matching a new file with the site grows with the plots and the obstacles`() {
        growthOf { size ->
            // In each field of 80 m stands 1 tree, and the new file draws both 3 m further east.
            val fields = List(size) { it % ROW * FIELD to it / ROW * FIELD }
            val trees =
                fields.map { (east, north) ->
                    val shape = point(east + 9, north + 9)
                    ConfirmedObstacle(null, "Tree", shape, Drawn.facts(ObstacleKind.TREE, shape))
                }
            val plots = fields.map { (east, north) -> rectangle(east, north, 80, 80) }.toTypedArray()
            val site = Drawn.newSite(Drawn.land(*plots, obstacles = trees)).revision
            val moved =
                fields.flatMap { (east, north) ->
                    listOf(rectangle(east + 3, north, 80, 80), point(east + 12, north + 9))
                }
            val shapes = moved.mapIndexed { i, shape -> DraftShape(i + 1, null, emptyList(), shape) }
            val match = { Matching(site).match(shapes, emptyList()) }
            match().count { it.match != null } shouldBe 2 * size
            match
        } shouldBeLessThan MOST
    }

    @Test
    fun `accepting the outlines of separate parcels grows with their number`() {
        val far = Drawn.newSite(Drawn.land(rectangle(-WIDTH, -WIDTH, 80, 80))).revision
        growthOf { size ->
            // In each parcel lies a plot that it replaces, so each parcel is matched again.
            val parcels = List(size) { rectangle(it % ROW * FIELD, it / ROW * FIELD, 80, 80) }
            val inside = List(size) { rectangle(it % ROW * FIELD + 9, it / ROW * FIELD + 9, 20, 20) }
            val draft = Drawn.draft(*(parcels + inside).toTypedArray(), current = far)
            val plots = draft.mark(Selection.Places((size + 1..2 * size).toSet()), Mark.PLOT, names, now)
            val all = (1..size).toSet()
            val accept = { plots.acceptOutlines(all, ObstacleWords(ObstacleWordList.words), names, far, now) }
            accept().shapes.count { it.mark == Mark.PLOT } shouldBe size
            accept
        } shouldBeLessThan MOST
    }

    @Test
    fun `finding what lies inside the outlines grows with the shapes`() {
        growthOf { size ->
            // The parcels of a row touch, so each row is 1 outline. In each parcel lies a yard.
            val at = List(size) { it % ROW * 80 to it / ROW * FIELD }
            val parcels = at.map { (east, north) -> rectangle(east, north, 80, 80) }
            val yards = at.map { (east, north) -> rectangle(east + 9, north + 9, 20, 20) }
            val draft = Drawn.draft(*(parcels + yards).toTypedArray())
            draft.suggestedOutlines.map(draft::shapeOf).size shouldBe size / ROW
            ({ draft.insideOutlines().also { inside -> inside.values.sumOf { it.size } shouldBe 2 * size } })
        } shouldBeLessThan MOST
    }

    @Test
    fun `solving where plots overlap grows with their number`() {
        growthOf { size ->
            // Each plot reaches 0.5 m into the next one in its row.
            val draft = plotsInRows(size, reach = 0.5)
            val review = { draft.reviewed() }
            review().overlaps.size shouldBe size - size / ROW
            review
        } shouldBeLessThan MOST
    }

    @Test
    fun `the answers for 2 plots grow with the number of plots`() {
        growthOf { size ->
            val draft = plotsInRows(size, reach = 10.0)
            ({ draft.overlapAnswers(1, 2, null).also { it.answers.size shouldBe 5 } })
        } shouldBeLessThan MOST
    }

    /** Plots in rows of [ROW]. Each one reaches this many metres into the next one in its row. */
    private fun plotsInRows(
        size: Int,
        reach: Double,
    ): SiteImport {
        val plots = List(size) { rectangle(it % ROW * FIELD, it / ROW * FIELD, FIELD + reach, 80) }
        return Drawn
            .draft(*plots.toTypedArray())
            .mark(Selection.Places((1..size).toSet()), Mark.PLOT, names, now)
    }

    @Test
    fun `finding the obstacles that take land away grows with their number and the corners of the land`() {
        val plane = LocalPlane(Drawn.at(0.0, 0.0))
        growthOf { size ->
            // Every second shape lies on the edge of the land, and the others just outside it.
            val land = plane.polygonOf(plotOf(size))
            val shapes = List(size) { plane.geometryOf(point(it % WIDTH, if (it % 2 == 0) 0 else -3)).grown(2.0) }
            ({ shapes.meeting(land).also { it.size shouldBe size / 2 } })
        } shouldBeLessThan MOST
    }

    /** A plot of 1,000 m by 1,000 m with this many [corners] along its south edge. */
    private fun plotOf(corners: Int): AreaShape {
        val south = List(corners) { point(it * WIDTH.toDouble() / corners, it % 2).position }
        return AreaShape(south + point(WIDTH, WIDTH).position + point(0, WIDTH).position + south.first())
    }

    /**
     * How many times the work of [SIZE] shapes is needed for twice as many. The
     * input is made before the counts. The larger size is counted last, so it
     * has seen all that the compiler did for the smaller one.
     */
    private fun growthOf(workFor: (size: Int) -> () -> Any): Double {
        val once = workFor(SIZE)
        val twice = workFor(2 * SIZE)
        val counts = List(ROUNDS) { bytesOf(once) to bytesOf(twice) }
        return counts.minOf { it.second }.toDouble() / counts.minOf { it.first }
    }

    private fun bytesOf(work: () -> Any): Long {
        val before = threads.currentThreadAllocatedBytes
        kept = work()
        return threads.currentThreadAllocatedBytes - before
    }

    private companion object {
        val threads = ManagementFactory.getThreadMXBean() as ThreadMXBean
        const val SIZE = 1000
        const val WIDTH = 1000
        const val ROW = 50
        const val FIELD = 100
        const val MOST = 2.5
        const val ROUNDS = 20
    }
}
