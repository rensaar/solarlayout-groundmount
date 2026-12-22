package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.site.domain.Drawn.names
import com.rensaar.solarlayout.site.domain.Drawn.now
import com.rensaar.solarlayout.site.domain.Drawn.point
import com.sun.management.ThreadMXBean
import io.kotest.matchers.comparables.shouldBeLessThan
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import java.lang.management.ManagementFactory

/**
 * Twice the shapes take at most 2.5 times the work, counted as the bytes
 * allocated, so a busy machine changes nothing (docs/how-to/keep-geometry-fast.md).
 */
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

    /** A plot of 1,000 m by 1,000 m with this many [corners] along its south edge. */
    private fun plotOf(corners: Int): AreaShape {
        val south = List(corners) { point(it * WIDTH.toDouble() / corners, it % 2).position }
        return AreaShape(south + point(WIDTH, WIDTH).position + point(0, WIDTH).position + south.first())
    }

    /** How many times the work of [SIZE] shapes is needed for twice as many. The input is made before the count. */
    private fun growthOf(workFor: (size: Int) -> () -> Any): Double {
        bytesOf(workFor(SIZE)) // Loads the classes, which is not part of the work.
        return bytesOf(workFor(2 * SIZE)).toDouble() / bytesOf(workFor(SIZE))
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
        const val MOST = 2.5
    }
}
