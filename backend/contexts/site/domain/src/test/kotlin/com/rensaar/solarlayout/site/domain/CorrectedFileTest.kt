package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.site.domain.ChangeKind.ADDED
import com.rensaar.solarlayout.site.domain.ChangeKind.CORRECTED
import com.rensaar.solarlayout.site.domain.ChangeKind.REMOVED
import com.rensaar.solarlayout.site.domain.ChangeKind.UNCHANGED
import com.rensaar.solarlayout.site.domain.Drawn.draft
import com.rensaar.solarlayout.site.domain.Drawn.line
import com.rensaar.solarlayout.site.domain.Drawn.names
import com.rensaar.solarlayout.site.domain.Drawn.now
import com.rensaar.solarlayout.site.domain.Drawn.path
import com.rensaar.solarlayout.site.domain.Drawn.point
import com.rensaar.solarlayout.site.domain.Drawn.rectangle
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.nulls.shouldBeNull
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import kotlin.math.cos
import kotlin.math.sin

/** What the import takes itself from a new land file for a site (Q100, A106 to A122). */
class CorrectedFileTest {
    private val words = ObstacleWords(ObstacleWordList.words)
    private val rules = SetbackRules(Setbacks.table)

    private fun site(
        vararg plots: AreaShape,
        obstacles: List<ConfirmedObstacle> = emptyList(),
    ) = Drawn.newSite(Drawn.land(*plots, obstacles = obstacles)).revision

    /** The site of a first import of these [shapes], where the user accepts the largest suggested outline. */
    private fun siteFrom(vararg shapes: Shape) =
        Drawn.newSite(draft(*shapes).acceptOutlines(setOf(1), words, names, null, now).confirm(null, now).land).revision

    private fun SiteImport.changes(current: SiteRevision) = changesAgainst(current).map { it.kind to it.place }

    private fun SiteImport.plots() = shapes.filter { it.mark == Mark.PLOT }.map { it.place }

    private fun SiteImport.savedPlots() = confirm(1, now).land.plots.size

    /** 1 area of 2 that touch, which crosses itself until the user keeps its larger part. */
    private val crossed = AreaShape(path(100 to 0, 200 to 0, 200 to 120, 220 to 100, 100 to 100, 100 to 0))

    @Test
    fun `a plot joined from 2 areas stays 1 plot, although 1 of them covers more than half of it (A113)`() {
        val (large, small) = rectangle(0, 0, 120, 100) to rectangle(120, 0, 80, 100)
        val current = siteFrom(large, small)

        val same = draft(large, small, current = current)
        val corrected = draft(large, rectangle(120, 0, 80, 90), current = current)

        same.changes(current) shouldContainExactly listOf(UNCHANGED to 3)
        corrected.changes(current) shouldContainExactly listOf(CORRECTED to 3)
        same.leftOut.shouldBeEmpty()
    }

    @Test
    fun `a point more or less on a straight side changes nothing, but one beside it does (A122)`() {
        fun landWith(vararg more: Pair<Number, Number>) =
            AreaShape(path(0 to 0, *more, 200 to 0, 200 to 100, 0 to 100, 0 to 0))
        val (plain, onSide) = landWith() to landWith(60 to 0, 100 to 0.009, 150 to 0)

        for ((before, after) in listOf(plain to onSide, onSide to plain)) {
            val current = site(before)
            draft(after, current = current).changes(current) shouldContainExactly listOf(UNCHANGED to 1)
        }
        val current = site(plain)
        draft(landWith(100 to 0.5), current = current).changes(current) shouldContainExactly listOf(CORRECTED to 1)
    }

    @Test
    fun `land with a curved edge is the same from any corner, and another curve is not (A122)`() {
        // Each corner lies within 1 cm of the line between the corners beside it.
        fun circle(
            radius: Double,
            first: Int = 0,
        ): AreaShape {
            val angles = List(360) { Math.toRadians(first + it.toDouble()) }
            val corners = angles.map { radius * cos(it) to radius * sin(it) }
            return AreaShape(path(*(corners + corners.first()).toTypedArray()))
        }
        val current = site(circle(50.0))

        draft(circle(50.0, first = 90), current = current).changes(current) shouldContainExactly
            listOf(UNCHANGED to 1)
        draft(circle(49.0), current = current).changes(current) shouldContainExactly listOf(CORRECTED to 1)
    }

    @Test
    fun `1 parcel of many that touch does not bring in the others (A117)`() {
        val parcels = Array(5) { rectangle(it * 100, 0, 100, 100) }
        val current = site(parcels[2])

        val draft = draft(*parcels, current = current)

        draft.changes(current) shouldContainExactly listOf(UNCHANGED to 3)
        draft
            .readiness(1, current, rules)
            .notices
            .filter {
                it.kind == NoticeKind.BESIDE_PLOT
            }.map { it.place } shouldContainExactly
            listOf(1, 2, 4, 5)
    }

    @Test
    fun `2 plots that touch stay 2, and a new area beside them is a new plot (A113, A117)`() {
        val (west, east) = rectangle(0, 0, 100, 100) to rectangle(100, 0, 100, 100)
        val current = site(west, east)

        draft(west, east, current = current).changes(current) shouldContainExactly
            listOf(UNCHANGED to 1, UNCHANGED to 2)
        draft(rectangle(0, 0, 100, 90), rectangle(100, 0, 100, 110), rectangle(200, 0, 50, 100), current = current)
            .changes(current) shouldContainExactly listOf(CORRECTED to 1, CORRECTED to 2, ADDED to 3)
    }

    @Test
    fun `a plot inside another stays, also when 1 of them changed (A120)`() {
        val (outer, inner) = rectangle(0, 0, 200, 200) to rectangle(50, 50, 50, 50)
        val current = site(outer, inner)

        draft(outer, inner, current = current).changes(current) shouldContainExactly
            listOf(UNCHANGED to 1, UNCHANGED to 2)
        draft(outer, rectangle(50, 50, 50, 45), current = current).changes(current) shouldContainExactly
            listOf(UNCHANGED to 1, CORRECTED to 2)
        draft(rectangle(-5, 0, 205, 200), inner, current = current).changes(current) shouldContainExactly
            listOf(CORRECTED to 1, UNCHANGED to 2)
    }

    @Test
    fun `a shifted copy of a file with many obstacles matches them all`() {
        val trees = List(400) { 5 + it % 20 * 20 to 5 + it / 20 * 20 }
        val obstacles =
            trees.map { (east, north) ->
                val tree = point(east, north)
                ConfirmedObstacle(null, "Tree", tree, Drawn.facts(ObstacleKind.TREE, tree))
            }
        val current = site(rectangle(0, 0, 400, 400), obstacles = obstacles)
        val moved = trees.map { (east, north) -> point(east + 6, north + 5) }.toTypedArray()

        val draft = draft(*moved, rectangle(6, 5, 400, 400), current = current)

        draft.changes(current) shouldContainExactly
            listOf(CORRECTED to 401) + List(400) { CORRECTED to it + 1 }
    }

    @Test
    fun `an obstacle is the area most like it, and not a larger one that covers it all (A118)`() {
        val pond = rectangle(20, 20, 30, 30)
        val facts = Drawn.facts(ObstacleKind.WATER_BODY, pond)
        val current = site(rectangle(0, 0, 200, 200), obstacles = listOf(ConfirmedObstacle(null, "Pond", pond, facts)))

        val draft =
            draft(rectangle(10, 10, 80, 80), rectangle(20, 20, 30, 28), rectangle(0, 0, 200, 200), current = current)

        draft.changes(current) shouldContainExactly listOf(UNCHANGED to 3, CORRECTED to 2)
    }

    @Test
    fun `land that matches nothing says so, takes nothing, and says so for the whole draft (A109, A116)`() {
        val current = site(rectangle(0, 0, 100, 100))

        // It covers less than half of the plot, so only the user can choose it.
        val draft = draft(rectangle(60, 0, 100, 100), current = current)

        draft.differentLand shouldBe true
        draft.plots().shouldBeEmpty()
        draft.confirmMatch(1, current.plots.single().id, current).differentLand shouldBe true
        draft(rectangle(0, 0, 100, 100), current = current).differentLand shouldBe false
        draft(rectangle(0, 0, 100, 100)).differentLand.shouldBeNull()
    }

    @Test
    fun `when a plot matches, the suggested plots and then the obstacles near them are taken (A111, A115)`() {
        val current = site(rectangle(0, 0, 100, 100))
        val shapes =
            listOf(
                "North" to rectangle(0, 300, 100, 100),
                "TL 132" to line(50 to 280, 50 to 420),
                "Field" to rectangle(0, 0, 100, 100),
                "Note" to line(10 to 10, 20 to 20),
            ).map { (name, shape) -> UploadedShape(name, emptyList(), shape) }

        val draft = draft(shapes, current)

        draft.shapes.map { it.mark } shouldContainExactly listOf(Mark.PLOT, Mark.OBSTACLE, Mark.PLOT, null)
        draft[2].type?.kind shouldBe ObstacleKind.TRANSMISSION_LINE
        draft.changes(current) shouldContainExactly listOf(UNCHANGED to 3, ADDED to 1, ADDED to 2)
        draft.canUndo shouldBe false
    }

    @Test
    fun `a shape that loses its match has its name in the file and the type that this name stands for (A114)`() {
        val road = line(50 to -20, 50 to 120)
        val facts = Drawn.facts(ObstacleKind.ROAD, road, width = 6.0)
        val current = site(rectangle(0, 0, 100, 100), obstacles = listOf(ConfirmedObstacle(null, "Main", road, facts)))
        val shapes =
            listOf("Land" to rectangle(0, 0, 100, 100), "TL 132" to road, "Line 7" to line(53 to -20, 53 to 120))
                .map { (name, shape) -> UploadedShape(name, emptyList(), shape) }
        val draft = draft(shapes, current)

        val chosen = draft.confirmMatch(3, current.obstacles.single().id, current)

        draft[2].name shouldBe "Main"
        (chosen[2].name to chosen[2].type?.kind) shouldBe ("TL 132" to ObstacleKind.TRANSMISSION_LINE)
        chosen[2].width.shouldBeNull()
        (chosen[3].name to chosen[3].width) shouldBe ("Main" to facts.width)
        chosen.markAsNew(3)[3].let { it.name to it.type } shouldBe ("Line 7" to null)
        chosen.undo(now).shapes shouldBe draft.shapes
    }

    @Test
    fun `choosing an area of a joined plot leaves the joined plot out, so no land is in 2 plots (A113)`() {
        val (large, small) = rectangle(0, 0, 120, 100) to rectangle(120, 0, 80, 100)
        val current = siteFrom(large, small)

        val chosen = draft(large, small, current = current).confirmMatch(1, current.plots.single().id, current)

        chosen.plots() shouldContainExactly listOf(1)
    }

    @Test
    fun `after a fix, the plot is matched with the outline that the area is now a part of (A119)`() {
        val current = site(rectangle(0, 0, 200, 100))
        val before = draft(rectangle(0, 0, 100, 100), crossed, current = current)

        val fixed = before.resolve(2, Resolution.KeepPart(0), current, now)

        before.changes(current) shouldContainExactly listOf(CORRECTED to 1)
        fixed.changes(current) shouldContainExactly listOf(UNCHANGED to 3)
        fixed.plots() shouldContainExactly listOf(3)
        fixed.undo(now).shapes shouldBe before.shapes
    }

    @Test
    fun `after a fix, an outline around plots that are found is not a plot that the file leaves out (A113)`() {
        val parcels = List(3) { rectangle(it * 110, 0, 100, 100) }
        val current = site(*parcels.toTypedArray())
        val outline = AreaShape(path(0 to 0, 320 to 0, 320 to 120, 340 to 100, 0 to 100, 0 to 0))
        val before = draft(parcels[0], parcels[1], outline, current = current)

        val fixed = before.resolve(3, Resolution.KeepPart(0), current, now)

        fixed.shapes.map { it.match?.id }.take(3) shouldContainExactly current.plots.take(2).map { it.id } + null
    }

    @Test
    fun `a file in which a plot of the site crosses itself cannot be saved until it is fixed or left out (Q101)`() {
        val current = site(rectangle(0, 0, 90, 100), rectangle(100, 0, 100, 100))
        val before = draft(rectangle(0, 0, 90, 100), crossed, current = current)

        val fixed = before.resolve(2, Resolution.KeepPart(0), current, now)
        val without = before.mark(2, Mark.LEFT_OUT)

        shouldThrow<ConfirmationRefused> { before.confirm(1, now) }.problems shouldContainExactly
            listOf(Problem(ProblemKind.OPEN_DEFECT, 2))
        fixed.savedPlots() shouldBe 2
        without.savedPlots() shouldBe 1
    }

    @Test
    fun `undoing a repair takes the area out of the joined plot again (A119)`() {
        val looped = AreaShape(path(100 to 0, 200 to 0, 200 to 101, 201 to 100, 100 to 100, 100 to 0))
        val current = site(rectangle(0, 0, 200, 100))
        val before = draft(rectangle(0, 0, 100, 100), looped, current = current)

        val undone = before.undoRepair(2, DefectKind.SELF_CROSSING, current, now)

        before.plots() shouldContainExactly listOf(3)
        undone.plots() shouldContainExactly listOf(1)
        undone.changes(current) shouldContainExactly listOf(CORRECTED to 1)
    }

    @Test
    fun `after a fix, the import takes no other match for land whose match the user took away (A114)`() {
        val current = site(rectangle(0, 0, 200, 100))
        val before = draft(rectangle(0, 0, 100, 100), crossed, current = current)

        val fixed = before.markAsNew(1).resolve(2, Resolution.KeepPart(0), current, now)

        fixed.changes(current) shouldContainExactly listOf(REMOVED to null, ADDED to 1, ADDED to 2)
        // Undo of the fix and then of the answer brings the match back, and the same fix then takes it.
        fixed
            .undo(now)
            .undo(now)
            .resolve(2, Resolution.KeepPart(0), current, now)
            .changes(current) shouldContainExactly listOf(UNCHANGED to 3)
    }

    /** The site is 1 parcel of 3 that touch, and the file has a new area beside them that crosses itself. */
    private val parcels = Array(3) { rectangle(-1000 + it * 100, 0, 100, 100) }

    @Test
    fun `new land is taken once the user fixes it, and brings in no other land (A121)`() {
        val current = site(parcels[0])
        val before = draft(*parcels, crossed, current = current)

        val fixed = before.resolve(4, Resolution.KeepPart(0), current, now)

        before.changes(current) shouldContainExactly listOf(UNCHANGED to 1)
        fixed.changes(current) shouldContainExactly listOf(UNCHANGED to 1, ADDED to 4)
        fixed.undo(now).shapes shouldBe before.shapes
        before.mark(4, Mark.LEFT_OUT).resolve(4, Resolution.KeepPart(0), current, now).changes(current) shouldBe
            before.changes(current)
    }

    @Test
    fun `a fixed area whose name stands for an obstacle is that obstacle or nothing, and never a plot (A121)`() {
        fun fixed(field: AreaShape): Pair<SiteImport, SiteRevision> {
            val current = site(field)
            val shapes = listOf("Field" to field, "Pond" to crossed)
            val draft = draft(shapes.map { (name, shape) -> UploadedShape(name, emptyList(), shape) }, current)
            return draft.resolve(2, Resolution.KeepPart(0), current, now) to current
        }

        val (near, land) = fixed(rectangle(0, 0, 90, 100))
        val (away, landAway) = fixed(parcels[0])

        near.changes(land) shouldContainExactly listOf(UNCHANGED to 1, ADDED to 2)
        near[2].type?.kind shouldBe ObstacleKind.WATER_BODY
        away.changes(landAway) shouldContainExactly listOf(UNCHANGED to 1)
    }

    @Test
    fun `a fixed area joins the new plot that it touches, unless the user named or marked that plot (A121)`() {
        val current = site(parcels[0])
        val before = draft(parcels[0], rectangle(0, 0, 100, 100), crossed, current = current)
        val named = before.describe(2, "North", null, now)

        val fixed = before.resolve(3, Resolution.KeepPart(0), current, now)
        val besideNamed = named.resolve(3, Resolution.KeepPart(0), current, now)

        before.changes(current) shouldContainExactly listOf(UNCHANGED to 1, ADDED to 2)
        fixed.changes(current) shouldContainExactly listOf(UNCHANGED to 1, ADDED to 4)
        besideNamed.changes(current) shouldContainExactly listOf(UNCHANGED to 1, ADDED to 2, ADDED to 3)
    }

    @Test
    fun `new land whose name ends with a word for an obstacle is 1, also once it is fixed (A158)`() {
        fun named(vararg shapes: Pair<String, AreaShape>) =
            shapes.map { (name, shape) -> UploadedShape(name, emptyList(), shape) }
        val (west, east) = rectangle(0, 0, 100, 100) to rectangle(100, 0, 100, 100)
        val current = site(west, east)
        val beside = named("West" to west, "East" to east, "Plot near the canal" to rectangle(200, 0, 50, 100))

        draft(beside, current)[3].type?.kind shouldBe ObstacleKind.CANAL

        val other = site(parcels[0])
        val file = named("A" to parcels[0], "B" to rectangle(0, 0, 100, 100), "Plot near the canal" to crossed)
        val fixed = draft(file, other).describe(2, "North", null, now).resolve(3, Resolution.KeepPart(0), other, now)

        fixed[3].type?.kind shouldBe ObstacleKind.CANAL
    }

    @Test
    fun `different land takes nothing after a fix (A109)`() {
        val current = site(parcels[0])

        val fixed = draft(crossed, current = current).resolve(1, Resolution.KeepPart(0), current, now)

        fixed.plots().shouldBeEmpty()
    }
}
