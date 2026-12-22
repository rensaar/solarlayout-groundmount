package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.site.domain.Drawn.corners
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
import io.kotest.matchers.doubles.plusOrMinus
import io.kotest.matchers.nulls.shouldBeNull
import io.kotest.matchers.nulls.shouldNotBeNull
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test

/** What is done and what is left in a draft from a file (A56, A61, A62, A64). */
class ProgressTest {
    private val field = rectangle(0, 0, 200, 200)

    /** An area [size] m wide that crosses itself, with a loop of 200 m². */
    private fun crossed(
        east: Int,
        size: Int = 100,
    ) = AreaShape(
        path(
            east to 0,
            east + size to 0,
            east + size to size + 20,
            east + size + 20 to size,
            east to size,
            east to 0,
        ),
    )

    private val words = ObstacleWords(ObstacleWordList.words)
    private val suggestions = SiteSuggestions(words, SetbackRules(Setbacks.table))

    private fun SiteImport.progressNow() = progress(startedFrom, suggestions).shouldNotBeNull()

    private fun SiteImport.areasToFix() = progressNow().areasToFix.map { it.place }

    private fun SiteImport.questions() = progressNow().let { it.questionsOpen to it.questionsAnswered }

    @Test
    fun `an unmarked area with an open defect is to be fixed, the largest first, if no outline holds it (A56)`() {
        val inField = AreaShape(path(50 to 50, 90 to 50, 90 to 98, 98 to 90, 50 to 90, 50 to 50))
        val draft = draft(field, inField, crossed(1000), crossed(2000, size = 150), line(3000 to 0, 3100 to 0))

        draft.areasToFix() shouldContainExactly listOf(4, 3)
        draft.mark(4, Mark.LEFT_OUT).areasToFix() shouldContainExactly listOf(3)
        draft.resolve(3, Resolution.KeepPart(0), null, now).areasToFix() shouldContainExactly listOf(4)
    }

    @Test
    fun `an area that can only be left out is to be fixed too, so that the user knows it is missing (A56)`() {
        val draft = draft(rectangle(0, 0, 100, 100, corners(90, 40, 20, 20)))

        draft.areasToFix().shouldBeEmpty()
        draft.undoRepair(1, DefectKind.CROSSING_HOLE, null, now).areasToFix() shouldContainExactly listOf(1)
    }

    @Test
    fun `the obstacles are checked until a plot is added, removed or drawn differently (A61)`() {
        val checked = draft(field, crossed(1000), point(10, 10)).mark(1, Mark.PLOT).checkObstacles(now)

        checked.progressNow().obstaclesChecked shouldBe true
        checked.mark(3, Mark.OBSTACLE).obstaclesChecked shouldBe true
        checked.describe(1, "North field", null, now).obstaclesChecked shouldBe true
        checked.mark(1, Mark.LEFT_OUT).obstaclesChecked shouldBe false
        checked.undo(now).obstaclesChecked shouldBe false

        val withOpenPlot = checked.mark(2, Mark.PLOT)
        withOpenPlot.obstaclesChecked shouldBe false
        val fixed = withOpenPlot.checkObstacles(now).resolve(2, Resolution.KeepPart(0), null, now)
        fixed.obstaclesChecked shouldBe false
        // Undoing the fix brings back the draft in which they were checked.
        fixed.undo(now).obstaclesChecked shouldBe true
    }

    @Test
    fun `a draft from the current revision has no progress, and no obstacles to check`() {
        val current = Drawn.newSite(Drawn.land(field)).revision
        val draft =
            NewImports(Drawn.ids, names).fromCurrentRevision(
                ProjectToChange(Drawn.tenant, Drawn.project, inProgress = null),
                current,
                Drawn.user,
                now,
            )

        draft.progress(current.number, suggestions).shouldBeNull()
        shouldThrow<ChangeRefused> { draft.checkObstacles(now) }.reason shouldBe Refusal.SHAPES_ARE_FIXED
    }

    @Test
    fun `an open defect in an obstacle is a question, and stays counted once it is answered (A62)`() {
        val draft = draft(field, crossed(1000), crossed(2000))
        val used = draft.mark(1, Mark.PLOT).mark(2, Mark.OBSTACLE).mark(3, Mark.OBSTACLE)
        val answered = used.resolve(2, Resolution.KeepPart(0), null, now)

        draft.questions() shouldBe (0 to 0)
        used.questions() shouldBe (2 to 0)
        answered.questions() shouldBe (1 to 1)
        // Leaving the shape out is an answer too, and undoing an answer asks again.
        answered.mark(3, Mark.LEFT_OUT).questions() shouldBe (0 to 2)
        answered.undo(now).questions() shouldBe (2 to 0)
        answered.undoRepair(2, DefectKind.SELF_CROSSING, null, now).questions() shouldBe (2 to 0)
    }

    @Test
    fun `a plot with an open defect is to be fixed, and is no question`() {
        val draft = draft(field, crossed(1000), crossed(2000))
        val used = draft.mark(1, Mark.PLOT).mark(2, Mark.PLOT).mark(3, Mark.OBSTACLE)
        val fixed = used.resolve(2, Resolution.KeepPart(0), null, now)

        used.progressNow().plotsToFix shouldContainExactly listOf(PlotToFix(2, "Shape 2"))
        used.questions() shouldBe (1 to 0)
        fixed.progressNow().plotsToFix.shouldBeEmpty()
        fixed.questions() shouldBe (1 to 0)
    }

    @Test
    fun `a proposed match is a question from the start, and answering it counts (A62)`() {
        val current = Drawn.newSite(Drawn.land(field)).revision
        val draft = draft(rectangle(0, 0, 200, 190), current = current)

        draft.questions() shouldBe (1 to 0)
        draft.confirmMatch(1, current.plots.single().id, current, now).questions() shouldBe (0 to 1)
        draft.markAsNew(1, names, now).questions() shouldBe (0 to 1)
    }

    @Test
    fun `a match that a joined outline takes from its part is still the same question`() {
        val current = Drawn.newSite(Drawn.land(field)).revision
        val draft = draft(rectangle(0, 0, 200, 120), rectangle(0, 120, 200, 120), current = current)

        draft.acceptOutlines(setOf(1), words, names, current, now).questions() shouldBe (1 to 0)
    }

    @Test
    fun `a missing type belongs to the obstacles, and is no question (A62)`() {
        val marked = draft(field, point(10, 10), point(20, 20)).mark(2, Mark.OBSTACLE).mark(3, Mark.OBSTACLE)
        val described = marked.describe(2, "Tree", ObstacleDescription(ObstacleKind.TREE), now)

        marked.progressNow().obstaclesWithoutType shouldBe 2
        described.progressNow().obstaclesWithoutType shouldBe 1
        marked.questions() shouldBe (0 to 0)
    }

    @Test
    fun `it is ready to confirm when nothing stops the confirmation`() {
        val draft = draft(field, point(10, 10))
        val accepted = draft.mark(1, Mark.PLOT)

        draft.progressNow().readyToConfirm shouldBe false
        // The obstacles are not checked, which does not stop it (A61).
        accepted.progressNow().readyToConfirm shouldBe true
        accepted.progressNow().plotsAccepted shouldBe 1
        accepted.progress(currentRevision = 1, suggestions)?.readyToConfirm shouldBe false
    }

    @Test
    fun `the area of the plots counts shared land once, and is not known while a plot has an open defect (Q28, A64)`() {
        val draft = draft(field, rectangle(100, 0, 200, 200), crossed(1000))
        val plots = draft.mark(1, Mark.PLOT).mark(2, Mark.PLOT)

        draft.areaOfPlots().shouldBeNull()
        plots.areaOfPlots().shouldNotBeNull().squareMetres shouldBe (60_000.0 plusOrMinus 1.0)
        plots.mark(3, Mark.PLOT).areaOfPlots().shouldBeNull()
    }

    @Test
    fun `a mark may give every selected obstacle its type, in 1 change (A65)`() {
        val road = ObstacleDescription(ObstacleKind.ROAD, width = Length(6.0))
        val described =
            draft(line(0 to 0, 90 to 0), line(0 to 9, 90 to 9)).mark(1, Mark.OBSTACLE).describe(1, "Road", road, now)

        val lines = described.markBoth(Mark.OBSTACLE, ObstacleKind.TRANSMISSION_LINE)

        lines.shapes.map { it.type } shouldContainExactly List(2) { ObstacleType.of(ObstacleKind.TRANSMISSION_LINE) }
        lines[1].width.shouldBeNull()
        lines.undo(now).shapes shouldBe described.shapes
        // The same type again keeps every fact, and so does a mark without a type.
        described.markBoth(Mark.OBSTACLE, ObstacleKind.ROAD).shapes.first() shouldBe described.shapes.first()
        described.markBoth(Mark.OBSTACLE, null).shapes.first() shouldBe described.shapes.first()
        shouldThrow<ChangeRefused> { described.markBoth(Mark.PLOT, ObstacleKind.ROAD) }
            .reason shouldBe Refusal.NOT_AN_OBSTACLE
    }

    private fun SiteImport.markBoth(
        mark: Mark,
        kind: ObstacleKind?,
    ) = mark(Selection.Places(1, 2), mark, names, now, kind)
}
