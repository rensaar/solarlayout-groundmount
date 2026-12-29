package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.site.domain.Drawn.now
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.doubles.plusOrMinus
import io.kotest.matchers.shouldBe
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource
import org.junit.jupiter.params.provider.ValueSource
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin
import kotlin.random.Random

/** Land whose edges nearly lie on each other, where an outline could not be saved, or an import failed. */
class RareLandTest {
    /** Real plots of `lakhusar_input.kmz`, by their places in the file. Some touch the others at 1 corner only. */
    @ParameterizedTest
    @ValueSource(
        strings = [
            "369 370",
            "24 25",
            "263 264",
            "501 502 503",
            "546 547 548 549 550",
            "532 533 536 539 540 541",
            "11 12 13 14 15 16 17 18 19 20",
        ],
    )
    fun `each outline that a file suggests can be saved with all its land, and the file again changes nothing`(
        places: String,
    ) {
        val file = plots("lakhusar_input.kmz", places)
        val site = savedOutlinesOf(file)

        val plane = LocalPlane.centredOn(file)
        val saved = Overlay.OnGrid.union(site.plots.map { plane.polygonOf(it.shape) })
        val drawn = Overlay.OnGrid.union(file.map(plane::polygonOf))
        Overlay.OnGrid.without(drawn, saved).area shouldBe (0.0 plusOrMinus 1.0)

        val again = Drawn.draft(*file.toTypedArray(), current = site)
        again.changesAgainst(site).filter { it.kind != ChangeKind.UNCHANGED }.shouldBeEmpty()
    }

    /** Found among 13,000 drawings: the import failed, or the site could not be saved. */
    @ParameterizedTest
    @ValueSource(ints = [24, 108, 461, 3621])
    fun `areas that cross in any way are imported and saved`(seed: Int) {
        savedOutlinesOf(areasAcross(Random(seed))).plots.isEmpty() shouldBe false
    }

    @ParameterizedTest
    @CsvSource("Salgar.kmz, 1130 1189", "Budharmora.kmz, 3 7 4 2", "lakhusar_input.kmz, 185 178 181")
    fun `an outline covers each of its plots, and holds the lines along them`(
        file: String,
        places: String,
    ) {
        val plots = plots(file, places)
        val outline = outerBoundaryOf(plots.map { Outline(null, emptyList(), listOf(1), it, isArea = true, it) })
        val plane = LocalPlane.centredOn(plots)

        for (plot in plots) {
            shareOf(plane.polygonOf(plot), plane.polygonOf(outline)) shouldBe (1.0 plusOrMinus 0.001)
            Enclosure(outline).holdsEdgeOf(plot) shouldBe true
        }
    }

    private fun plots(
        file: String,
        places: String,
    ) = SampleFiles.areas(file).let { areas -> places.split(" ").map { areas[it.toInt()] } }

    private fun savedOutlinesOf(file: List<AreaShape>): SiteRevision {
        val draft = Drawn.draft(*file.toTypedArray())
        val all = (1..draft.suggestedOutlines.size).toSet()
        val taken = draft.acceptOutlines(all, ObstacleWords(ObstacleWordList.words), Drawn.names, null, now)
        return Drawn.newSite(taken.confirm(null, now).land).revision
    }

    private fun areasAcross(random: Random) =
        List(random.nextInt(2, 7)) {
            val east = random.nextDouble(0.0, 200.0)
            val north = random.nextDouble(0.0, 200.0)
            if (random.nextInt(3) == 0) {
                val west = random.nextInt(0, 20) * 10.0 + listOf(0.0, 0.5, 0.99, 1e-5, 3.3).random(random)
                Drawn.rectangle(west, random.nextInt(0, 20) * 10.0, random.side(), random.side())
            } else {
                val corners = random.nextInt(3, 14)
                val path =
                    List(corners) {
                        val angle = 2 * PI * it / corners
                        val reach = random.nextDouble(15.0, 120.0)
                        (east + reach * cos(angle)) to (north + reach * sin(angle))
                    }
                AreaShape(Drawn.path(*(path + path.first()).toTypedArray()))
            }
        }

    private fun Random.side() = nextInt(1, 15) * 10
}
