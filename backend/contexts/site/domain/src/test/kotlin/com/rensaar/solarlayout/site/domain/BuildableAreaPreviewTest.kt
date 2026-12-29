package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.site.domain.Drawn.corners
import com.rensaar.solarlayout.site.domain.Drawn.land
import com.rensaar.solarlayout.site.domain.Drawn.line
import com.rensaar.solarlayout.site.domain.Drawn.point
import com.rensaar.solarlayout.site.domain.Drawn.rectangle
import io.kotest.matchers.collections.shouldHaveSize
import io.kotest.matchers.doubles.plusOrMinus
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import kotlin.math.PI

class BuildableAreaPreviewTest {
    private val field = rectangle(0, 0, 100, 100)

    /** The areas in this test are for 5 m from the boundary, whatever the table says. */
    private val table = Setbacks.table.map { if (it.appliesTo == null) it.copy(distance = Length(5.0)) else it }

    private fun preview(
        land: ConfirmedLand,
        table: List<DefaultSetback> = this.table,
    ) = BuildableAreaPreview.of(Drawn.newSite(land).revision, SetbackRules(table))

    private fun obstacle(
        shape: Shape,
        kind: ObstacleKind,
        width: Double? = null,
    ) = ConfirmedObstacle(null, "Obstacle", shape, Drawn.facts(kind, shape, width))

    private infix fun BuildableAreaPreview.shouldBeAbout(squareMetres: Double) =
        area.squareMetres shouldBe (squareMetres plusOrMinus 1.0)

    @Test
    fun `the boundary setback applies along the outer boundary and each hole`() {
        preview(land(field)) shouldBeAbout 8_100.0

        // Around a hole the setback has round corners, 5 m from each corner.
        val aroundHole = 400 + 4 * 20 * 5 + PI * 25
        preview(land(rectangle(0, 0, 100, 100, corners(40, 40, 20, 20)))) shouldBeAbout 8_100 - aroundHole
    }

    @Test
    fun `no setback applies between plots that touch, overlap or lie within 1 m`() {
        preview(land(field, rectangle(100, 0, 100, 100))) shouldBeAbout 190.0 * 90
        preview(land(field, rectangle(90, 0, 100, 100))) shouldBeAbout 180.0 * 90
        // The gap of 0.8 m itself belongs to no plot.
        preview(land(field, rectangle(100.8, 0, 100, 100))) shouldBeAbout 190.0 * 90
        preview(land(field, rectangle(102, 0, 100, 100))) shouldBeAbout 2 * 8_100.0
    }

    @Test
    fun `an obstacle is taken out with its setback, wherever it is drawn`() {
        val building = obstacle(rectangle(95, 0, 20, 100), ObstacleKind.BUILDING)
        val outside = obstacle(rectangle(200, 0, 20, 100), ObstacleKind.BUILDING)

        preview(land(field, obstacles = listOf(building, outside))) shouldBeAbout 85.0 * 90
    }

    @Test
    fun `half the width of a road drawn as a line is added on each side`() {
        val across = line(50 to -50, 50 to 150)

        preview(land(field, obstacles = listOf(obstacle(across, ObstacleKind.ROAD)))) shouldBeAbout 80.0 * 90
        preview(land(field, obstacles = listOf(obstacle(across, ObstacleKind.ROAD, 8.0)))) shouldBeAbout 72.0 * 90
    }

    @Test
    fun `a line of unknown voltage takes the setback of 132 kV (Q105)`() {
        val line = obstacle(line(0 to -50, 0 to 150), ObstacleKind.TRANSMISSION_LINE)

        preview(land(field, obstacles = listOf(line))) shouldBeAbout (95 - 13.5) * 90
    }

    @Test
    fun `an obstacle's own setback takes the place of the default, also when it is 0 m (Q103)`() {
        val road = obstacle(line(50 to -50, 50 to 150), ObstacleKind.ROAD)

        preview(land(field, obstacles = listOf(road.copy(ownSetback = Length(12.0))))) shouldBeAbout (90.0 - 24) * 90
        preview(land(field, obstacles = listOf(road.copy(ownSetback = Length(0.0))))) shouldBeAbout 90.0 * 90
    }

    @Test
    fun `the ground under the canopy of a tree drawn as a point is taken out, half its width on each side (Q98)`() {
        val tree = obstacle(point(50, 50), ObstacleKind.TREE)
        val wide = tree.copy(facts = tree.facts.copy(canopyWidth = Length(20.0)))

        // The circle is drawn with 32 sides.
        preview(land(field, obstacles = listOf(tree))) shouldBeAbout 8_100 - PI * 2.5 * 2.5
        preview(land(field, obstacles = listOf(wide))).area.squareMetres shouldBe (8_100 - PI * 100 plusOrMinus 3.0)
    }

    @Test
    fun `a plot's own setback applies along its own part of the edge, and reaches into the plot beside it`() {
        val beside = rectangle(100, 0, 100, 100)
        val both = land(field, beside)
        val own =
            both.copy(
                plots =
                    both.plots.map {
                        if (it.shape ==
                            beside
                        ) {
                            it.copy(ownSetback = Length(20.0))
                        } else {
                            it
                        }
                    },
            )

        // From where the plots meet, 20 m reaches 215 m2 further into the field at the top, and again below (A132).
        val expected = 95.0 * 90 + 80.0 * 60 - 2 * 215.2
        preview(own).area.squareMetres shouldBe (expected plusOrMinus 5.0)
    }

    @Test
    fun `where 2 plots have the same edge, the larger setback applies (A129)`() {
        val both = land(field, field)
        val own = both.copy(plots = both.plots.mapIndexed { i, plot -> plot.copy(ownSetback = Length(5.0 + 5 * i)) })

        preview(own) shouldBeAbout 80.0 * 80
    }

    @Test
    fun `the setback of the site applies to each plot, and a hole takes that of its plot`() {
        val withHole = land(rectangle(0, 0, 100, 100, corners(40, 40, 20, 20)))
        val expected = 80.0 * 80 - (400 + 4 * 20 * 10 + PI * 100)

        preview(land(field).copy(plotSetback = Length(10.0))) shouldBeAbout 80.0 * 80
        val own = withHole.plots.map { it.copy(ownSetback = Length(10.0)) }
        for (site in listOf(withHole.copy(plotSetback = Length(10.0)), withHole.copy(plots = own))) {
            preview(site).area.squareMetres shouldBe (expected plusOrMinus 3.0)
        }
    }

    @Test
    fun `a changed table changes the preview`() {
        val table = Setbacks.table.map { if (it.appliesTo == null) it.copy(distance = Length(10.0)) else it }

        preview(land(field), table) shouldBeAbout 6_400.0
    }

    @Test
    fun `the shapes show land that an obstacle cuts in 2`() {
        val road = obstacle(line(50 to -50, 50 to 150), ObstacleKind.ROAD)

        preview(land(field, obstacles = listOf(road))).shapes shouldHaveSize 2
    }

    @Test
    fun `a site too small for its setback has nothing left`() {
        preview(land(rectangle(0, 0, 9, 9))).shapes shouldHaveSize 0
    }

    @Test
    fun `Budharmora keeps the land between its plots`() {
        // Worked out with Shapely. With a setback around each plot it would be 21.5 ha.
        val plots = SampleFiles.areas("Budharmora.kmz").toTypedArray()

        preview(land(*plots)).area.squareMetres shouldBe (EXPECTED plusOrMinus 20.0)
    }

    private companion object {
        const val EXPECTED = 231_615.0
    }
}
