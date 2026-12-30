package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.site.domain.Drawn.now
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.doubles.plusOrMinus
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource
import org.junit.jupiter.params.provider.ValueSource
import org.locationtech.jts.algorithm.locate.SimplePointInAreaLocator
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

    @Test
    fun `an outline saved with a hairline, before hairlines were taken away, is the same plot`() {
        // The outline goes 2 m along its south edge, east of the land, and back.
        val old = listOf(0 to 0, 100 to 0, 102 to 0.0001, 100 to 0.000001, 100 to 100, 0 to 100, 0 to 0)
        val site = Drawn.newSite(Drawn.land(AreaShape(Drawn.path(*old.toTypedArray())))).revision

        // 2 plots of a file, which it joins into the same land.
        val again = Drawn.draft(Drawn.rectangle(0, 0, 50, 100), Drawn.rectangle(50, 0, 50, 100), current = site)

        again.changesAgainst(site).map { it.kind } shouldBe listOf(ChangeKind.UNCHANGED)
    }

    /** Rounding decided which of them joined: some came out apart, some were lost, or the import failed. */
    @ParameterizedTest
    @CsvSource("2, 2", "20, 2", "20, 5")
    fun `parcels exactly 1 m apart are 1 outline with all their land`(
        columns: Int,
        rows: Int,
    ) {
        val parcels = List(columns * rows) { Drawn.rectangle(it % columns * 21, it / columns * 21, 20, 20) }

        val saved = savedOutlinesOf(parcels).plots.single()

        val plane = LocalPlane.centredOn(parcels)
        val drawn = Overlay.OnGrid.union(parcels.map(plane::polygonOf))
        Overlay.OnGrid.without(drawn, plane.polygonOf(saved.shape)).area shouldBe (0.0 plusOrMinus 1.0)
    }

    /**
     * Rounding loses the small parcel when the 3 are joined. The gap filled between the large ones is larger, which
     * hid it, and the import failed. Found among 2 million places for the small parcel.
     */
    @Test
    fun `a parcel beside 2 larger ones that join is an outline of its own`() {
        val south = parcel(75.9 to 17.7, 75.905656 to 17.6999999, 75.9056561 to 17.703614, 75.9 to 17.7036141)
        val north = parcel(75.9 to 17.7036204, 75.9056561 to 17.7036204, 75.9056562 to 17.7072345, 75.9 to 17.7072346)
        val small =
            parcel(
                75.9067427 to 17.7035099,
                75.9068165 to 17.7035642,
                75.9067022 to 17.7037067,
                75.9066284 to 17.7036524,
            )

        val draft = Drawn.draft(south, north, small)

        draft.suggestedOutlines.map { it.places } shouldBe listOf(listOf(1, 2), listOf(3))
    }

    private fun parcel(vararg corners: Pair<Double, Double>) =
        corners.map { (longitude, latitude) -> Position(longitude, latitude) }.let { AreaShape(it + it.first()) }

    /** Found among 13,000 drawings: the import failed, or the site could not be saved. */
    @ParameterizedTest
    @ValueSource(ints = [24, 108, 461, 3621])
    fun `areas that cross in any way are imported and saved`(seed: Int) {
        val file = areasAcross(Random(seed))
        val plane = LocalPlane.centredOn(file)
        val drawn = file.map(plane::polygonOf)

        val saved = Overlay.OnGrid.union(savedOutlinesOf(file).plots.map { plane.polygonOf(it.shape) })

        Overlay.OnGrid.without(saved, Overlay.OnGrid.union(drawn)).area shouldBe (0.0 plusOrMinus 1.0)
        for (area in drawn) {
            // An area that lies inside the others for 95% is no land of its own, so the rest of it is left out (A43).
            val own = Overlay.OnGrid.without(area, Overlay.OnGrid.union(drawn - area)).area
            val expected = if (own <= area.area * 0.05) own else 0.0
            Overlay.OnGrid.without(area, saved).area shouldBe (expected plusOrMinus 1.0)
        }
    }

    /** The outline as it was saved before outlines were cleared. The exact way fails for each of these. */
    @ParameterizedTest
    @CsvSource(
        "Salgar.kmz, 1130 1189",
        "Budharmora.kmz, 3 7 4 2",
        "lakhusar_input.kmz, 185 178 181",
        "lakhusar_input.kmz, 73 74 75",
        "lakhusar_input.kmz, 546 547 548 549 550",
    )
    fun `how much of a plot such an outline covers is known, and what they are together`(
        file: String,
        places: String,
    ) {
        val plots = plots(file, places)
        val plane = LocalPlane.centredOn(plots)
        val land = Land(plots)
        val outline = plane.polygonOf(land.plane.areasOf(land.pieces.maxBy { it.area }).single())

        for (plot in plots.map(plane::polygonOf)) {
            // Each plot lies in the outline, or apart from it.
            val covered = if (SimplePointInAreaLocator.isContained(plot.interiorPoint.coordinate, outline)) 1.0 else 0.0
            shareOf(plot, outline) shouldBe (covered plusOrMinus 0.001)
            val most = outline.area + plot.area * (1 - covered)
            union(listOf(outline, plot)).area shouldBe (most plusOrMinus 1.0)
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
