package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Voltage
import com.rensaar.solarlayout.site.domain.Drawn.line
import com.rensaar.solarlayout.site.domain.Drawn.names
import com.rensaar.solarlayout.site.domain.Drawn.now
import com.rensaar.solarlayout.site.domain.Drawn.point
import com.rensaar.solarlayout.site.domain.Drawn.rectangle
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test

/** What auto mode suggests, and what accepting it does (Q82 to Q85). */
class SiteSuggestionTest {
    private val words = ObstacleWords(ObstacleWordList.words)
    private val suggestions = SiteSuggestions(words, SetbackRules(Setbacks.table))

    /** A plot of 1,000 m by 1,000 m. */
    private val land = "Land" to rectangle(0, 0, 1000, 1000)

    private fun draft(
        vararg shapes: Pair<String, Shape>,
        current: SiteRevision? = null,
    ) = Drawn.draft(shapes.map { (name, shape) -> UploadedShape(name, emptyList(), shape) }, current)

    private fun SiteImport.plots() = suggestions.suggestFor(this).outlines.map { it.places }

    private fun SiteImport.suggested() = suggestions.suggestFor(this).obstacles.map { it.place to it.type.kind }

    /** The obstacles that are suggested once the suggested plots are accepted. */
    private fun SiteImport.obstacles(current: SiteRevision? = null) = acceptPlots(current).suggested()

    private fun SiteImport.acceptPlots(current: SiteRevision? = null): SiteImport {
        val numbers = suggestions.suggestFor(this).outlines.map { suggestedOutlines.indexOf(it) + 1 }
        return acceptOutlines(numbers.toSet(), words, names, current, now)
    }

    private fun SiteImport.acceptObstacles(vararg places: Int) = acceptObstacles(places.toSet(), suggestions, now)

    @Test
    fun `an outline named as an obstacle, or under 1 percent of the largest, is not suggested as land`() {
        val lake = "Lake" to rectangle(2000, 0, 2000, 2000)
        val draft =
            draft(land, lake, "Box" to rectangle(5000, 0, 99, 100), "Corner" to rectangle(6000, 0, 101, 100))

        draft.plots() shouldContainExactly listOf(listOf(1), listOf(4))
    }

    @Test
    fun `a word at the end of a name takes no land away (A74)`() {
        val names = listOf("Plot near the canal", "Village road", "33 kV line")
        val draft = draft(*names.mapIndexed { i, name -> name to rectangle(i * 2000, 0, 1000, 1000) }.toTypedArray())

        draft.plots() shouldContainExactly listOf(listOf(1), listOf(2), listOf(3))
        draft.obstacles().shouldBeEmpty()
    }

    @Test
    fun `an area that a plot is joined from is land, unless its name starts with a word`() {
        val draft =
            draft(
                "Plot near the canal" to rectangle(0, 0, 500, 1000),
                "Field" to rectangle(500, 0, 500, 1000),
                "Farm house" to rectangle(200, 200, 10, 10),
                "Pond" to rectangle(1000, 0, 50, 1000),
            )

        draft.plots() shouldContainExactly listOf(listOf(1, 2, 4))
        draft.obstacles() shouldContainExactly
            listOf(3 to ObstacleKind.BUILDING, 4 to ObstacleKind.WATER_BODY)
    }

    @Test
    fun `an area that may still be land is no obstacle by the end of its name`() {
        val name = "Plot near the canal"
        val crossed = AreaShape(Drawn.path(1000 to 0, 1100 to 0, 1100 to 120, 1120 to 100, 1000 to 100, 1000 to 0))
        val inside = AreaShape(Drawn.path(100 to 50, 200 to 50, 200 to 170, 220 to 150, 100 to 150, 100 to 50))

        // The user chose 1 of 2 outlines by hand, and the other one is still suggested as land.
        draft(land, name to rectangle(1010, 0, 900, 900)).mark(1, Mark.PLOT).suggested().shouldBeEmpty()
        // An area that crosses itself is suggested as land once it is fixed. Inside a plot it is no new land.
        draft(land, name to crossed).mark(1, Mark.PLOT).suggested().shouldBeEmpty()
        draft(land, "Farm house" to inside).mark(1, Mark.PLOT).suggested() shouldContainExactly
            listOf(2 to ObstacleKind.BUILDING)
    }

    @Test
    fun `a small outline beside the land whose name ends with a word is suggested next`() {
        val draft = draft(land, "Farm house" to rectangle(1010, 0, 20, 20), "Box" to rectangle(1010, 100, 20, 20))

        val plots = draft.acceptPlots()

        plots.shapes.map { it.mark } shouldContainExactly listOf(Mark.PLOT, null, Mark.LEFT_OUT)
        plots.suggested() shouldContainExactly listOf(2 to ObstacleKind.BUILDING)
        plots.plotsWait() shouldBe false
    }

    @Test
    fun `a voltage alone suggests a line, also drawn as an area, but never as a point`() {
        val draft =
            draft(
                land,
                "33 kV line" to line(-500 to 500, 1500 to 500),
                "33 kV corridor" to rectangle(100, 100, 20, 20),
                "33 kV pole" to point(300, 300),
            )

        draft.obstacles() shouldContainExactly
            listOf(2 to ObstacleKind.TRANSMISSION_LINE, 3 to ObstacleKind.TRANSMISSION_LINE)
    }

    @Test
    fun `a named shape is suggested when it is inside a plot, crosses its edge or is within the largest setback`() {
        val draft =
            draft(
                land,
                "Pond" to rectangle(100, 100, 20, 20),
                "TL132" to line(-500 to 500, 1500 to 500),
                "Road" to line(1044 to 0, 1044 to 1000),
                "Road 2" to line(1045 to 0, 1045 to 1000),
                "Shed" to rectangle(200, 200, 10, 10),
            )

        draft.obstacles() shouldContainExactly
            listOf(2 to ObstacleKind.WATER_BODY, 3 to ObstacleKind.TRANSMISSION_LINE, 4 to ObstacleKind.ROAD)
    }

    @Test
    fun `a suggested line says at once when its voltage is to be checked`() {
        val lines = listOf("TL132" to 100, "TL" to 200).map { (name, north) -> name to line(0 to north, 900 to north) }
        val draft = draft(land, *lines.toTypedArray(), "Road" to line(0 to 300, 900 to 300)).acceptPlots()

        suggestions.suggestFor(draft).obstacles.map { it.voltageToCheck } shouldContainExactly
            listOf(null, VoltageToCheck.NOT_KNOWN, null)
    }

    @Test
    fun `a stream drawn as an area is a water body, and a point is never a road or water`() {
        val draft =
            draft(
                land,
                "Nala" to rectangle(100, 100, 20, 20),
                "Nala 2" to line(0 to 300, 900 to 300),
                "Rasta" to point(500, 500),
                "Pond" to point(600, 500),
                "Room" to point(700, 500),
            )

        draft.obstacles() shouldContainExactly
            listOf(2 to ObstacleKind.WATER_BODY, 3 to ObstacleKind.STREAM, 6 to ObstacleKind.BUILDING)
    }

    @Test
    fun `a line is never suggested as a tree, whatever it is called (A102)`() {
        val neem = ObstacleWords(listOf(ObstacleWord("neem", ObstacleKind.TREE)))
        val draft = draft(land, "Neem" to line(0 to 300, 900 to 300), "Neem 2" to point(600, 500)).acceptPlots()

        val obstacles = SiteSuggestions(neem, SetbackRules(Setbacks.table)).suggestFor(draft).obstacles

        obstacles.map { it.place } shouldContainExactly listOf(3)
    }

    @Test
    fun `a shape that has a mark, a match or only 1 way out is not suggested`() {
        val pond = rectangle(100, 100, 20, 20)
        val current =
            Drawn
                .newSite(
                    Drawn.land(
                        rectangle(0, 0, 1000, 1000),
                        obstacles =
                            listOf(ConfirmedObstacle(null, "Yard", pond, Drawn.facts(ObstacleKind.OTHER, pond))),
                    ),
                ).revision
        // 2 corners in different places enclose nothing.
        val noArea = AreaShape(Drawn.path(300 to 300, 310 to 300, 300 to 300))
        val pond2 = "Pond 2" to rectangle(200, 100, 20, 20)
        val draft = draft(land, "Pond" to pond, pond2, "Pond 3" to noArea, current = current)

        // The import takes the suggested one itself, because the plot matches (A111).
        draft.shapes.map { it.type?.kind } shouldContainExactly
            listOf(null, ObstacleKind.OTHER, ObstacleKind.WATER_BODY, null)
        draft.obstacles(current).shouldBeEmpty()
    }

    @Test
    fun `accepting obstacles marks the chosen ones, leaves the others out and checks them, in 1 change`() {
        val plots =
            draft(
                land,
                "TL132" to line(-500 to 500, 1500 to 500),
                "Room 4" to point(700, 500),
                "Pond" to rectangle(200, 200, 10, 10),
                "Shed" to rectangle(300, 200, 10, 10),
            ).acceptPlots()

        val accepted = plots.acceptObstacles(2, 3)

        accepted.shapes.map { it.mark } shouldContainExactly
            listOf(Mark.PLOT, Mark.OBSTACLE, Mark.OBSTACLE, Mark.LEFT_OUT, null)
        accepted[2].type shouldBe ObstacleType.of(ObstacleKind.TRANSMISSION_LINE, Voltage(132_000.0))
        accepted[3].type shouldBe ObstacleType.of(ObstacleKind.BUILDING)
        accepted.obstaclesChecked shouldBe true
        accepted.undo(now).let { it.shapes to it.obstaclesChecked } shouldBe (plots.shapes to false)
        plots.acceptObstacles().let { it.obstaclesChecked to it[2].mark } shouldBe (true to Mark.LEFT_OUT)
        shouldThrow<ChangeRefused> { plots.acceptObstacles(2, 5) }.reason shouldBe Refusal.NO_SUCH_SUGGESTION
    }

    @Test
    fun `only obstacles of the plots are suggested, also for land that the user chose by hand`() {
        val far = "Far" to rectangle(5000, 0, 900, 900)
        val draft =
            draft(land, far, "Pond" to rectangle(100, 100, 20, 20), "Pond 2" to rectangle(5100, 100, 20, 20))

        draft.suggested().shouldBeEmpty()
        draft.acceptOutlines(setOf(1), words, names, null, now).suggested() shouldContainExactly
            listOf(3 to ObstacleKind.WATER_BODY)
        draft.mark(2, Mark.PLOT).suggested() shouldContainExactly listOf(4 to ObstacleKind.WATER_BODY)
    }

    @Test
    fun `an outline named as an obstacle is not left out with the land, so it can be suggested next`() {
        val draft = draft(land, "Lake" to rectangle(1010, 0, 500, 500), "Box" to rectangle(5000, 0, 10, 10))

        val plots = draft.acceptPlots()

        plots.shapes.map { it.mark } shouldContainExactly listOf(Mark.PLOT, null, Mark.LEFT_OUT)
        plots.suggested() shouldContainExactly listOf(2 to ObstacleKind.WATER_BODY)
    }

    private fun SiteImport.plotsWait() = suggestions.suggestFor(this).outlines.any(::isWaiting)

    @Test
    fun `a suggestion waits until the user answers it, and again once that is undone`() {
        fun SiteImport.waiting() = progress(null, suggestions)?.let { plotsWait() to it.obstaclesSuggested }
        val draft = draft(land, "Pond" to rectangle(100, 100, 20, 20))
        val plots = draft.acceptPlots()

        draft.waiting() shouldBe (true to false)
        plots.waiting() shouldBe (false to true)
        plots.acceptObstacles(2).waiting() shouldBe (false to false)
        plots.checkObstacles(now).waiting() shouldBe (false to false)
        plots.acceptObstacles(2).undo(now).waiting() shouldBe (false to true)
        plots.undo(now).waiting() shouldBe (true to false)
        // A pond alone is no land to accept.
        draft("Pond" to rectangle(0, 0, 100, 100)).waiting() shouldBe (false to false)
    }

    @Test
    fun `an outline joined from pieces waits until it is accepted or left out`() {
        val pieces = arrayOf("A" to rectangle(0, 0, 100, 100), "B" to rectangle(100, 0, 100, 100))
        val draft = draft(*pieces, "C" to rectangle(500, 0, 100, 100))

        draft.acceptOutlines(setOf(1, 2), words, names, null, now).plotsWait() shouldBe false
        draft.acceptOutlines(setOf(2), words, names, null, now).plotsWait() shouldBe false
        draft.mark(3, Mark.PLOT).plotsWait() shouldBe true
    }

    private fun SiteImport.chosen() = suggestions.chosenIn(this).map { suggestedOutlines.indexOf(it) + 1 }

    private fun SiteImport.accept(vararg numbers: Int) = acceptOutlines(numbers.toSet(), words, names, null, now)

    @Test
    fun `each suggested plot is chosen until the user says which land it is, and then that land alone (A150)`() {
        val draft =
            draft(
                "A" to rectangle(0, 0, 200, 100),
                "B" to rectangle(500, 0, 150, 100),
                "C" to rectangle(1000, 0, 100, 100),
                "Pond" to rectangle(2000, 0, 50, 50),
            )
        draft.chosen() shouldContainExactly listOf(1, 2, 3)

        val byHand = draft.mark(2, Mark.PLOT)
        byHand.chosen() shouldContainExactly listOf(2)
        byHand.accept(2).chosen() shouldContainExactly listOf(2)
        draft.accept(1, 3).chosen() shouldContainExactly listOf(1, 3)
        // With no plot, nobody has said it yet, but what the user left out stays out.
        byHand.undo(now).chosen() shouldContainExactly listOf(1, 2, 3)
        draft.mark(1, Mark.LEFT_OUT).chosen() shouldContainExactly listOf(2, 3)
    }

    @Test
    fun `land that is joined from pieces is chosen as a whole, or not when the user took a piece of it (A150)`() {
        val pieces = arrayOf("A" to rectangle(0, 0, 100, 100), "B" to rectangle(100, 0, 100, 100))
        val draft = draft(*pieces, "C" to rectangle(500, 0, 100, 100))
        draft.chosen() shouldContainExactly listOf(1, 2)

        draft.accept(1).chosen() shouldContainExactly listOf(1)
        draft.accept(1).accept(1, 2).chosen() shouldContainExactly listOf(1, 2)
        draft.mark(3, Mark.PLOT).chosen() shouldContainExactly listOf(2)
        draft.mark(1, Mark.PLOT).chosen().shouldBeEmpty()
    }

    private val walked =
        arrayOf(
            "bw2" to point(100, 100),
            "bw" to point(0, 0),
            "bw1" to point(110, 0),
            "bw4" to point(0, 100),
        )

    @Test
    fun `points with 1 word and running numbers are a boundary in number order, and then no borewells`() {
        val draft = draft(*walked, "bw 2" to point(50, 50), "Borewell" to point(60, 50))

        // A number that is there twice leaves the order open. A missing 1 does not.
        draft.plots().shouldBeEmpty()
        val run = draft(*walked, "Borewell" to point(60, 50))
        run.plots() shouldContainExactly listOf(listOf(2, 3, 1, 4))
        run.obstacles() shouldContainExactly listOf(5 to ObstacleKind.OTHER)
        run
            .acceptPlots()
            .shapes
            .last()
            .let { it.joinedFrom to it.mark } shouldBe (listOf(2, 3, 1, 4) to Mark.PLOT)
    }

    @Test
    fun `a run of points that crosses itself, ends far from its start or lies in a file with areas is no boundary`() {
        val crossing = listOf(0 to 0, 100 to 100, 100 to 0, 0 to 100)
        val open = listOf(0 to 0, 100 to 0, 200 to 10, 300 to 0)

        fun runOf(points: List<Pair<Int, Int>>) = points.mapIndexed { i, (x, y) -> "P$i" to point(x, y) }.toTypedArray()

        draft(*runOf(crossing)).plots().shouldBeEmpty()
        draft(*runOf(open)).plots().shouldBeEmpty()
        draft(*walked, "Land" to rectangle(500, 0, 50, 50)).plots() shouldContainExactly listOf(listOf(5))
    }
}
