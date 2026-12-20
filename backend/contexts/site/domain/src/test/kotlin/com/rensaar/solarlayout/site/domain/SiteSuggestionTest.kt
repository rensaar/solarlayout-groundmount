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
    private val suggestions = SiteSuggestions(ObstacleWords(ObstacleWordList.words), SetbackRules(Setbacks.table))

    /** A plot of 1,000 m by 1,000 m. */
    private val land = "Land" to rectangle(0, 0, 1000, 1000)

    private fun draft(
        vararg shapes: Pair<String, Shape>,
        current: SiteRevision? = null,
    ) = Drawn.draft(shapes.map { (name, shape) -> UploadedShape(name, emptyList(), shape) }, current)

    private fun SiteImport.plots() = suggestions.suggestFor(this).outlines.map { it.places }

    private fun SiteImport.obstacles() = suggestions.suggestFor(this).obstacles.map { it.place to it.type.kind }

    private fun SiteImport.accept(current: SiteRevision? = null) = acceptSuggestion(suggestions, names, current, now)

    @Test
    fun `an outline named as an obstacle, or under 1 percent of the largest, is not suggested as land`() {
        val lake = "Lake" to rectangle(2000, 0, 2000, 2000)
        val draft =
            draft(land, lake, "Box" to rectangle(5000, 0, 99, 100), "Corner" to rectangle(6000, 0, 101, 100))

        draft.plots() shouldContainExactly listOf(listOf(1), listOf(4))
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
    fun `a shape that has a mark, a match or only 1 way out is not suggested`() {
        val pond = rectangle(100, 100, 20, 20)
        val current =
            Drawn
                .newSite(
                    Drawn.land(
                        rectangle(0, 0, 1000, 1000),
                        obstacles =
                            listOf(ConfirmedObstacle(null, "Yard", pond, Drawn.facts(ObstacleKind.OTHER))),
                    ),
                ).revision
        // 2 corners in different places enclose nothing.
        val noArea = AreaShape(Drawn.path(300 to 300, 310 to 300, 300 to 300))
        val pond2 = "Pond 2" to rectangle(200, 100, 20, 20)
        val draft = draft(land, "Pond" to pond, pond2, "Pond 3" to noArea, current = current)

        draft.obstacles() shouldContainExactly listOf(3 to ObstacleKind.WATER_BODY)
        draft.mark(3, Mark.LEFT_OUT).obstacles().shouldBeEmpty()
    }

    @Test
    fun `accepting takes the plots and obstacles in 1 change and leaves the rest unmarked`() {
        val draft =
            draft(
                land,
                "TL132" to line(-500 to 500, 1500 to 500),
                "Room 4" to point(700, 500),
                "Shed" to rectangle(200, 200, 10, 10),
            )

        val accepted = draft.accept()

        suggestions.suggestFor(draft).leftOut shouldBe accepted.leftOut.size
        accepted.shapes.map { it.mark } shouldContainExactly listOf(Mark.PLOT, Mark.OBSTACLE, Mark.OBSTACLE, null)
        accepted[2].type shouldBe ObstacleType.of(ObstacleKind.TRANSMISSION_LINE, Voltage(132_000.0))
        accepted[3].type shouldBe ObstacleType.of(ObstacleKind.BUILDING)
        accepted.obstaclesChecked shouldBe true
        accepted.progress(null, suggestions)?.readyToConfirm shouldBe true
        accepted.undo(now).let { it.shapes to it.obstaclesChecked } shouldBe (draft.shapes to false)
    }

    @Test
    fun `a file without a clean boundary has nothing to accept`() {
        val draft = draft("Pond" to rectangle(0, 0, 100, 100))

        draft.obstacles().shouldBeEmpty()
        shouldThrow<ChangeRefused> { draft.accept() }.reason shouldBe Refusal.NOTHING_SUGGESTED
    }

    @Test
    fun `the suggestion is open until the user makes a change, and again once it is undone`() {
        val draft = draft(land, "Pond" to rectangle(100, 100, 20, 20))

        fun SiteImport.isOpen() = progress(null, suggestions)?.suggestionOpen

        draft.isOpen() shouldBe true
        draft.accept().isOpen() shouldBe false
        draft.accept().undo(now).isOpen() shouldBe true
        // A pond alone is no land to accept.
        draft("Pond" to rectangle(0, 0, 100, 100)).isOpen() shouldBe false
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
            .accept()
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
