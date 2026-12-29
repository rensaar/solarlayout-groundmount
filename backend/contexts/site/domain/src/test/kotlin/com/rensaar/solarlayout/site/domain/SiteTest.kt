package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.Voltage
import com.rensaar.solarlayout.site.domain.Drawn.corners
import com.rensaar.solarlayout.site.domain.Drawn.facts
import com.rensaar.solarlayout.site.domain.Drawn.land
import com.rensaar.solarlayout.site.domain.Drawn.line
import com.rensaar.solarlayout.site.domain.Drawn.newSite
import com.rensaar.solarlayout.site.domain.Drawn.point
import com.rensaar.solarlayout.site.domain.Drawn.rectangle
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.collections.shouldNotContain
import io.kotest.matchers.doubles.plusOrMinus
import io.kotest.matchers.nulls.shouldBeNull
import io.kotest.matchers.nulls.shouldNotBeNull
import io.kotest.matchers.shouldBe
import io.kotest.matchers.shouldNotBe
import org.junit.jupiter.api.Test

class SiteTest {
    private fun revise(
        site: Site,
        land: ConfirmedLand,
    ) = site.revise(land, Drawn.ids, Drawn.timeZones, Drawn.now)

    private infix fun Area.shouldBeAbout(squareMetres: Double) =
        this.squareMetres shouldBe (squareMetres plusOrMinus squareMetres * 1e-5)

    private infix fun Length.shouldBeAbout(metres: Double) = this.metres shouldBe (metres plusOrMinus 0.02)

    @Test
    fun `a new site belongs to its project and starts at revision 1`() {
        val (site, revision) = newSite(land(rectangle(0, 0, 100, 100)))

        site.projectId shouldBe Drawn.project
        site.currentRevision shouldBe 1
        revision.siteId shouldBe site.id
        revision.number shouldBe 1
        revision.timeZone shouldBe Drawn.zone
        revision.source shouldBe Drawn.source
    }

    @Test
    fun `a project has at most 1 site`() {
        val (site) = newSite(land(rectangle(0, 0, 100, 100)))

        shouldThrow<ProjectHasSite> {
            NewSites(Drawn.ids, Drawn.timeZones)
                .add(Drawn.tenant, Drawn.project, site, land(rectangle(0, 0, 100, 100)), Drawn.now)
        }
    }

    @Test
    fun `a removed site takes no change, and its project can get a new 1 (ADR 049)`() {
        val land = land(rectangle(0, 0, 100, 100))
        val removed = newSite(land).site.remove(openDraft = null, toldOf = null, Drawn.now)

        shouldThrow<SiteRemoved> { revise(removed, land) }
        shouldThrow<SiteRemoved> { removed.remove(openDraft = null, toldOf = null, Drawn.now) }
        val next = NewSites(Drawn.ids, Drawn.timeZones).add(Drawn.tenant, Drawn.project, removed, land, Drawn.now).site
        next.id shouldNotBe removed.id
        next.currentRevision shouldBe 1
    }

    @Test
    fun `a removal is refused when a draft is open that the person was not told of (A105)`() {
        val site = newSite(land(rectangle(0, 0, 100, 100))).site
        val (open, other) = List(2) { SiteImportId.next(Drawn.ids) }

        shouldThrow<DraftNotNamed> { site.remove(open, toldOf = null, Drawn.now) }.importId shouldBe open
        shouldThrow<DraftNotNamed> { site.remove(open, toldOf = other, Drawn.now) }
        site.remove(open, toldOf = open, Drawn.now).state shouldBe SiteState.REMOVED
        // The draft that the person was told of can have ended since then.
        site.remove(openDraft = null, toldOf = other, Drawn.now).state shouldBe SiteState.REMOVED
    }

    @Test
    fun `the next revision takes the next number, keeps matched IDs and gives new land a new ID`() {
        val (site, first) = newSite(land(rectangle(0, 0, 100, 100)))
        val kept = first.plots.single().id

        val (moved, second) =
            revise(
                site,
                ConfirmedLand(
                    listOf(
                        ConfirmedPlot(kept, "Plot 1", rectangle(0, 0, 100, 90)),
                        ConfirmedPlot(null, "Plot 2", rectangle(200, 0, 100, 90)),
                    ),
                    emptyList(),
                    Drawn.source,
                ),
            )

        moved.currentRevision shouldBe 2
        second.number shouldBe 2
        second.plots.first().id shouldBe kept
        first.plots.map { it.id } shouldNotContain second.plots.last().id
    }

    @Test
    fun `a revision has at least 1 plot and no ID twice`() {
        val (site, revision) = newSite(land(rectangle(0, 0, 100, 100)))
        val twice = ConfirmedPlot(revision.plots.single().id, "Plot 1", rectangle(0, 0, 100, 100))

        shouldThrow<IllegalArgumentException> { newSite(land()) }
        shouldThrow<IllegalArgumentException> {
            revise(site, ConfirmedLand(listOf(twice, twice), emptyList(), Drawn.source))
        }
    }

    @Test
    fun `a plot is refused when its boundary is open or crosses itself`() {
        val open = AreaShape(corners(0, 0, 100, 100).dropLast(1))
        val crossed = AreaShape(Drawn.path(0 to 0, 100 to 100, 100 to 0, 0 to 100, 0 to 0))

        shouldThrow<IllegalArgumentException> { newSite(land(open)) }
        shouldThrow<IllegalArgumentException> { newSite(land(crossed)) }
    }

    @Test
    fun `a hole is not part of a plot's area, nor of any perimeter`() {
        val (_, revision) = newSite(land(rectangle(0, 0, 100, 100, corners(40, 40, 20, 20))))

        val plot = revision.plots.single()
        plot.area shouldBeAbout 9_600.0
        plot.perimeter shouldBeAbout 400.0
        revision.area shouldBeAbout 9_600.0
        revision.perimeter shouldBeAbout 400.0
    }

    @Test
    fun `land that 2 plots share counts once`() {
        val (_, revision) = newSite(land(rectangle(0, 0, 100, 100), rectangle(90, 0, 100, 100)))

        revision.area shouldBeAbout 19_000.0
        revision.perimeter shouldBeAbout 580.0
        revision.sumOfPlotAreas shouldBeAbout 20_000.0
        revision.plotsShareLand shouldBe true
    }

    @Test
    fun `plots that touch, or share up to 1 m² by an error of drawing, share no land (A30)`() {
        val touching = newSite(land(rectangle(0, 0, 100, 100), rectangle(100, 0, 100, 100))).revision
        val nearly = newSite(land(rectangle(0, 0, 100, 100), rectangle(99.995, 0, 100, 100))).revision

        touching.plotsShareLand shouldBe false
        nearly.plotsShareLand shouldBe false
    }

    @Test
    fun `an obstacle has an area or a length, as it is drawn, and a point has neither (Q64)`() {
        fun obstacle(shape: Shape) = ConfirmedObstacle(null, "Thing", shape, facts(ObstacleKind.OTHER, shape))
        val pond = obstacle(rectangle(20, 20, 30, 10, corners(25, 22, 5, 2)))
        val road = obstacle(line(500 to 0, 500 to 300, 900 to 300))
        val tree = obstacle(point(5, 5))

        val (_, revision) = newSite(land(rectangle(0, 0, 100, 100), obstacles = listOf(pond, road, tree)))

        val (area, length, neither) = revision.obstacles
        revision.areaOf(area).shouldNotBeNull() shouldBeAbout 290.0
        revision.lengthOf(area).shouldBeNull()
        revision.areaOf(length).shouldBeNull()
        revision.lengthOf(length).shouldNotBeNull() shouldBeAbout 700.0
        revision.areaOf(neither).shouldBeNull()
        revision.lengthOf(neither).shouldBeNull()
    }

    @Test
    fun `the outer edge joins plots up to 1 m apart, and not plots further apart`() {
        val near = newSite(land(rectangle(0, 0, 100, 100), rectangle(100.9, 0, 100, 100))).revision
        val far = newSite(land(rectangle(0, 0, 100, 100), rectangle(101.1, 0, 100, 100))).revision

        near.perimeter shouldBeAbout 601.8
        near.area shouldBeAbout 20_000.0
        far.perimeter shouldBeAbout 800.0
    }

    @Test
    fun `a slot narrower than 1 m inside 1 plot stays part of its perimeter`() {
        val slotted =
            AreaShape(
                Drawn.path(
                    0 to 0,
                    100 to 0,
                    100 to 100,
                    50.5 to 100,
                    50.5 to 50,
                    50 to 50,
                    50 to 100,
                    0 to 100,
                    0 to 0,
                ),
            )

        newSite(land(slotted)).revision.perimeter shouldBeAbout 500.0
    }

    @Test
    fun `the 8 plots of Budharmora share edges, overlap a little and have 1 outer edge`() {
        val (_, revision) = newSite(land(*SampleFiles.areas("Budharmora.kmz").toTypedArray()))

        // Worked out with Shapely on a plane centred on the site.
        revision.plots.sumOf { it.area.squareMetres } shouldBe (245_034.8 plusOrMinus 1.0)
        revision.area shouldBeAbout 244_250.4
        revision.perimeter.metres shouldBe (2_491.2 plusOrMinus 0.1)
    }

    @Test
    fun `the centroid is the centre of the land, not of its corners`() {
        // An L of 20,000 m² around (100, 50) and 10,000 m² around (50, 150).
        val l = AreaShape(Drawn.path(0 to 0, 200 to 0, 200 to 100, 100 to 100, 100 to 200, 0 to 200, 0 to 0))

        val centroid = newSite(land(l)).revision.centroid

        val expected = Drawn.at(250.0 / 3, 250.0 / 3)
        centroid.longitude shouldBe (expected.longitude plusOrMinus 1e-8)
        centroid.latitude shouldBe (expected.latitude plusOrMinus 1e-8)
    }

    @Test
    fun `an obstacle outside the plots is kept as drawn`() {
        val drawn = line(500 to 0, 500 to 900)
        val road = ConfirmedObstacle(null, "Road", drawn, facts(ObstacleKind.ROAD, drawn, width = 6.0))

        val (_, revision) = newSite(land(rectangle(0, 0, 100, 100), obstacles = listOf(road)))

        revision.obstacles.map { it.shape } shouldContainExactly listOf(road.shape)
    }

    @Test
    fun `only a transmission line has a voltage and a current, and it is AC unless told otherwise`() {
        val line = ObstacleType.of(ObstacleKind.TRANSMISSION_LINE)
        val road = ObstacleType.of(ObstacleKind.ROAD, Voltage(33_000.0), LineCurrent.DC)

        line.lineVoltage.shouldBeNull()
        line.lineCurrent shouldBe LineCurrent.AC
        road.lineVoltage.shouldBeNull()
        road.lineCurrent.shouldBeNull()
    }

    @Test
    fun `an obstacle has a type that its shape can be, with the facts it then takes and no other`() {
        val tree = facts(ObstacleKind.TREE, point(0, 0))

        fun obstacle(
            shape: Shape,
            facts: ObstacleFacts,
        ) = Obstacle(ObstacleId.next(Drawn.ids), "Obstacle", shape, facts)

        obstacle(point(0, 0), tree)
        for (wrong in listOf(tree.copy(height = null), tree.copy(canopyWidth = null), tree.copy(width = Length(3.0)))) {
            shouldThrow<IllegalArgumentException> { obstacle(point(0, 0), wrong) }
        }
        shouldThrow<IllegalArgumentException> { obstacle(rectangle(0, 0, 9, 9), tree) }
        shouldThrow<IllegalArgumentException> { obstacle(line(0 to 0, 9 to 0), tree) }
        shouldThrow<IllegalArgumentException> { tree.copy(height = Length(-1.0)) }
        shouldThrow<IllegalArgumentException> { tree.copy(canopyWidth = Length(0.0)) }
    }

    @Test
    fun `a height of 0 was not given, and an obstacle that takes none says neither (A148)`() {
        val building = ObstacleFacts(ObstacleType.of(ObstacleKind.BUILDING), Length(0.0))

        building.isHeightGiven shouldBe false
        building.copy(height = Length(0.5)).isHeightGiven shouldBe true
        ObstacleFacts(ObstacleType.of(ObstacleKind.CANAL), height = null).isHeightGiven shouldBe null
    }
}
