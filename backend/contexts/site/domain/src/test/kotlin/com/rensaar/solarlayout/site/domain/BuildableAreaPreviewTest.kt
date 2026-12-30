package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.site.domain.Drawn.areaLimit
import com.rensaar.solarlayout.site.domain.Drawn.corners
import com.rensaar.solarlayout.site.domain.Drawn.land
import com.rensaar.solarlayout.site.domain.Drawn.line
import com.rensaar.solarlayout.site.domain.Drawn.now
import com.rensaar.solarlayout.site.domain.Drawn.point
import com.rensaar.solarlayout.site.domain.Drawn.rectangle
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.collections.shouldHaveSize
import io.kotest.matchers.doubles.plusOrMinus
import io.kotest.matchers.doubles.shouldBeLessThan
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

    private val rules = SetbackRules(table)

    private fun SiteImport.markAs(
        place: Int,
        kind: ObstacleKind,
    ) = mark(Selection.Places(place), Mark.OBSTACLE, Drawn.names, now, kind)

    /** The site once this draft is saved. */
    private fun RevisedSite.saved(draft: SiteImport) =
        site.revise(draft.confirm(revision.number, now, revision).land, Drawn.ids, Drawn.timeZones, now)

    private infix fun BuildableAreaPreview.shouldBeAbout(squareMetres: Double) =
        area.squareMetres shouldBe (squareMetres plusOrMinus 1.0)

    @Test
    fun `a draft has the preview that its site has once it is saved (Q120)`() {
        val drawn = Drawn.draft(field, rectangle(100, 0, 100, 100), point(50, 50), line(150 to -50, 150 to 150))
        val named =
            drawn
                .mark(1, Mark.PLOT)
                .mark(2, Mark.PLOT)
                .describe(1, "Field", null, now, GivenSetback(Length(9.0)))
                .givePlotSetback(GivenSetback(Length(7.0)), now)
                .markAs(3, ObstacleKind.OTHER)
                .describe(
                    3,
                    "Tank",
                    ObstacleDescription(ObstacleKind.OTHER),
                    now,
                    GivenSetback(Length(2.0)),
                ).markAs(4, ObstacleKind.TRANSMISSION_LINE)
        val site = Drawn.newSite(named.confirm(null, now).land)

        named.buildableAreaPreview(null, null, rules, areaLimit) shouldBe BuildableAreaPreview.of(site.revision, rules)

        // A corrected file keeps an obstacle added by hand only while it is on the new land.
        val byHand = Drawn.edit(site.revision).addObstacle(ObstacleKind.TREE, point(20, 20), Drawn.names, now)
        byHand.buildableAreaPreview(1, site.revision, rules, areaLimit).area.squareMetres shouldBeLessThan
            BuildableAreaPreview.of(site.revision, rules).area.squareMetres
        val second = site.saved(byHand)
        for (corrected in listOf(field, rectangle(40, 0, 60, 100))) {
            val again = Drawn.draft(corrected, current = second.revision)
            val saved = second.saved(again).revision
            again.buildableAreaPreview(2, second.revision, rules, areaLimit) shouldBe
                BuildableAreaPreview.of(saved, rules)
        }
    }

    @Test
    fun `the preview of a draft knows which plot keeps the land that 2 plots share`() {
        val beside = rectangle(90, 0, 80, 100)
        val draft =
            Drawn
                .draft(field, beside)
                .mark(1, Mark.PLOT)
                .mark(2, Mark.PLOT)
                .describe(2, "Beside", null, now, GivenSetback(Length(20.0)))
        shouldThrow<ConfirmationRefused> { draft.buildableAreaPreview(null, null, rules, areaLimit) }
        val solved = draft.keepSharedLand(2, 1, null, now)
        val site = Drawn.newSite(solved.confirm(null, now).land)

        solved.buildableAreaPreview(null, null, rules, areaLimit) shouldBe
            BuildableAreaPreview.of(site.revision, rules)

        // The same file again: the plot that has the land today keeps it, so nothing is left to solve.
        val again = Drawn.draft(field, beside, current = site.revision)
        again.buildableAreaPreview(1, site.revision, rules, areaLimit) shouldBe
            BuildableAreaPreview.of(site.saved(again).revision, rules)
    }

    @Test
    fun `a draft that could not be saved has no preview, and gives the same reasons (A154)`() {
        val draft = Drawn.draft(field, point(50, 50)).mark(1, Mark.PLOT).mark(2, Mark.OBSTACLE)

        val refused = shouldThrow<ConfirmationRefused> { draft.buildableAreaPreview(null, null, rules, areaLimit) }

        refused.problems shouldBe shouldThrow<ConfirmationRefused> { draft.confirm(null, now) }.problems
        shouldThrow<ImportClosed> { draft.discard(now).buildableAreaPreview(null, null, rules, areaLimit) }
    }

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
    fun `land that 2 obstacles or their setbacks share is taken out once`() {
        val first = rectangle(40, 0, 10, 100)
        // Each building is kept clear by 5 m. The last pair is 6 m apart, so only their setbacks overlap.
        val pairs =
            mapOf(
                rectangle(45, 0, 15, 100) to 30,
                rectangle(50, 0, 10, 100) to 30,
                rectangle(56, 0, 10, 100) to 36,
            )

        for ((second, taken) in pairs) {
            val both = listOf(first, second).map { obstacle(it, ObstacleKind.BUILDING) }
            preview(land(field, obstacles = both)) shouldBeAbout (90.0 - taken) * 90
        }
    }

    @Test
    fun `the shapes on the map have the area that the number says, also around a pond`() {
        val pond = obstacle(rectangle(40, 40, 20, 20), ObstacleKind.WATER_BODY)

        val preview = preview(land(field, obstacles = listOf(pond)))

        val plane = LocalPlane.centredOn(preview.shapes)
        preview.shapes.sumOf { plane.polygonOf(it).area } shouldBe (preview.area.squareMetres plusOrMinus 1.0)
        // 10 m around the pond, with round corners of 32 sides.
        preview.area.squareMetres shouldBe (8_100 - (400 + 4 * 20 * 10 + PI * 100) plusOrMinus 3.0)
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
    fun `a line that ends in a small hook keeps its setback on both sides`() {
        val wide = rectangle(0, 0, 700, 200)
        val corners = arrayOf(600 to 150, 599.9 to 149.54, 589.45 to 103.11, 29.35 to 141.55)

        fun left(road: Shape) =
            preview(land(wide, obstacles = listOf(obstacle(road, ObstacleKind.ROAD, 14.0)))).area.squareMetres

        left(line(*corners, 29.37 to 141.56)) shouldBe (left(line(*corners)) plusOrMinus 1.0)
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
    fun `a plot keeps its own setback where joining the plots moved the outer edge a little`() {
        // A small plot beside a large one, where the outer edge leaves out a corner of a few millimetres.
        val salgar = SampleFiles.areas("Salgar.kmz")
        val pair = listOf(salgar[1852], salgar[2138])
        val far = salgar[45]
        val expected = preview(land(*pair.toTypedArray()).copy(plotSetback = Length(12.0))).area.squareMetres

        val farAway = Land(listOf(far)).area.squareMetres
        val all = land(*pair.toTypedArray(), far)
        val own =
            all.copy(
                plots =
                    all.plots.mapIndexed { i, plot ->
                        plot.copy(
                            ownSetback =
                                Length(
                                    if (i ==
                                        2
                                    ) {
                                        0.0
                                    } else {
                                        12.0
                                    },
                                ),
                        )
                    },
            )
        preview(own).area.squareMetres shouldBe (expected + farAway plusOrMinus 20.0)
    }

    @Test
    fun `a plot takes no land with the edge of the plot beside it, where joining them moved the outer edge a little`() {
        val salgar = SampleFiles.areas("Salgar.kmz")
        val land = Land(listOf(salgar[1846], salgar[1847], salgar[2138]))
        val plot = land.plane.polygonOf(salgar[1846])

        val whole = land.insideSetbacks(List(3) { Length(0.0) })
        val left = land.insideSetbacks(listOf(Length(12.0), Length(0.0), Length(0.0)))

        whole.without(left).without(plot.grown(12.1)).area shouldBe (0.0 plusOrMinus 1.0)
    }

    @Test
    fun `on real land, 1 plot without a setback changes nothing further away from it than the setback of the others`() {
        val areas = SampleFiles.areas("lakhusar_input.kmz")
        val rough = LocalPlane.centredOn(areas)
        val valid = areas.filter { rough.polygonOf(it).isValid }
        val land = Land(valid)
        val plots = valid.map(land.plane::polygonOf)

        val everywhere = land.insideSetbacks(plots.map { Length(12.0) })
        val butOne = land.insideSetbacks(plots.mapIndexed { i, _ -> Length(if (i == 0) 0.0 else 12.0) })

        butOne.without(everywhere).without(plots.first().grown(12.1)).area shouldBe (0.0 plusOrMinus 1.0)
        // Less setback never takes land away.
        everywhere.without(butOne).area shouldBe (0.0 plusOrMinus 1.0)
    }

    @Test
    fun `the edge across a gap between 2 plots takes the larger setback of the 2 (A129)`() {
        val both = land(field, rectangle(100.9, 0, 100, 100))
        val own =
            both.copy(
                plots =
                    both.plots.mapIndexed { i, plot ->
                        plot.copy(
                            ownSetback =
                                Length(
                                    if (i ==
                                        0
                                    ) {
                                        0.0
                                    } else {
                                        12.0
                                    },
                                ),
                        )
                    },
            )

        // The second plot loses 12 m on 3 sides. In the field, 12 m reaches a quarter circle around 2 corners.
        preview(own) shouldBeAbout 88.0 * 76 + 10_000 - PI * 144 / 2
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
    fun `a site with a setback of 0 m keeps its land, also where 2 plots nearly touch`() {
        // Joining these 2 plots leaves a line without any land, which no obstacle can be taken out of.
        val lakhusar = SampleFiles.areas("lakhusar_input.kmz")
        val (plot, beside) = listOf(lakhusar[443], lakhusar[444])
        val overThePlot = obstacle(plot, ObstacleKind.BUILDING).copy(ownSetback = Length(0.0))
        val site = land(plot, beside, obstacles = listOf(overThePlot)).copy(plotSetback = Length(0.0))

        preview(site) shouldBeAbout Land(listOf(beside)).area.squareMetres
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
